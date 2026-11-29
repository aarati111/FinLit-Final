'use strict';
const config = require('../config/env');
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { toIso, round2 } = require('../utils/format');
const orders = require('../services/order.service');
const payments = require('../services/payment.service');

const { lowStockThreshold, utcOffsetMinutes } = config.store;
const OFFSET = Number(utcOffsetMinutes); // validated as an integer at startup, safe to inline

/** "2026-11-22" (store local date) -> UTC Date boundaries. */
function localDayStartUtc(dateText) {
  return new Date(Date.parse(`${dateText}T00:00:00Z`) - OFFSET * 60000);
}
function dateRange({ from, to }) {
  return {
    start: from ? localDayStartUtc(from) : null,
    endExclusive: to ? new Date(localDayStartUtc(to).getTime() + 86400000) : null,
  };
}
/** Build "col >= ? AND col < ?" for the optional from/to dates. */
function rangeClause(column, range) {
  const parts = [];
  const params = [];
  if (range.start) {
    parts.push(`${column} >= ?`);
    params.push(range.start);
  }
  if (range.endExclusive) {
    parts.push(`${column} < ?`);
    params.push(range.endExclusive);
  }
  return { sql: parts.length ? ` AND ${parts.join(' AND ')}` : '', params };
}
const localDay = (column) => `DATE(DATE_ADD(${column}, INTERVAL ${OFFSET} MINUTE))`;

const emptyStatusCounts = () => ({ Processing: 0, Shipped: 0, 'Out for Delivery': 0, Delivered: 0, Cancelled: 0 });

// =====================================================================
// DASHBOARD
// =====================================================================
const dashboard = asyncHandler(async (req, res) => {
  const [[books]] = await pool.query('SELECT COUNT(*) AS n FROM books');
  const [[orderTotal]] = await pool.query('SELECT COUNT(*) AS n FROM orders');
  const [[customers]] = await pool.query("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'");
  // Revenue = only payments an administrator has verified as Paid.
  const [[revenue]] = await pool.query("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'Paid'");
  const [[lowStock]] = await pool.query('SELECT COUNT(*) AS n FROM books WHERE stock <= ?', [lowStockThreshold]);

  const [lowStockRows] = await pool.query(
    'SELECT id, name, stock FROM books WHERE stock <= ? ORDER BY stock ASC, name ASC LIMIT 6',
    [lowStockThreshold]
  );
  const [statusRows] = await pool.query('SELECT order_status, COUNT(*) AS n FROM orders GROUP BY order_status');
  const orderStatus = emptyStatusCounts();
  statusRows.forEach((r) => {
    orderStatus[r.order_status] = Number(r.n);
  });

  const [pendingPayments] = await pool.query("SELECT COUNT(*) AS n FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.status = 'Pending' AND o.order_status <> 'Cancelled'");
  const [recentRows] = await pool.query(
    `SELECT o.order_id, o.customer_name, o.total, o.order_status, o.created_at, p.status AS payment_status
       FROM orders o JOIN payments p ON p.order_id = o.id
      ORDER BY o.created_at DESC, o.id DESC LIMIT 5`
  );

  res.json({
    totals: {
      books: Number(books.n),
      orders: Number(orderTotal.n),
      customers: Number(customers.n),
      revenue: Number(revenue.total),
      lowStockBooks: Number(lowStock.n),
      pendingPayments: Number(pendingPayments[0].n),
    },
    lowStockBooks: lowStockRows.map((b) => ({ id: b.id, name: b.name, stock: Number(b.stock) })),
    recentOrders: recentRows.map((o) => ({
      orderId: o.order_id,
      userName: o.customer_name,
      orderDate: toIso(o.created_at),
      total: Number(o.total),
      orderStatus: o.order_status,
      paymentStatus: o.payment_status,
    })),
    orderStatus,
  });
});

// =====================================================================
// ORDERS / PAYMENTS (admin views)
// =====================================================================
const listOrders = asyncHandler(async (req, res) =>
  res.json({ orders: await orders.listOrdersForAdmin(req.query) })
);
const getOrder = asyncHandler(async (req, res) =>
  res.json({ order: await orders.getOrderDetail(req.params.orderId) })
);
const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orders.updateDeliveryStatus(req.user, req.params.orderId, req.body.status, req.body.note);
  res.json({ message: `Order marked as ${req.body.status}.`, order });
});

const listPayments = asyncHandler(async (req, res) =>
  res.json({ payments: await payments.listPaymentsForAdmin(req.query) })
);
const verifyPayment = asyncHandler(async (req, res) =>
  res.json({ message: 'Payment verified and receipt issued.', payment: await payments.verifyPayment(req.user, req.params.reference, req.body) })
);
const rejectPayment = asyncHandler(async (req, res) =>
  res.json({ message: 'Payment rejected. The order was cancelled and stock restored.', payment: await payments.rejectPayment(req.user, req.params.reference, req.body.note) })
);

// =====================================================================
// CUSTOMERS
// =====================================================================
// `orders` counts placed orders that were not cancelled; `spending` counts verified (Paid) payments only.
const CUSTOMER_SQL = `
  SELECT u.id, u.name, u.email, u.phone, u.created_at, u.last_login_at,
         COUNT(DISTINCT CASE WHEN o.order_status <> 'Cancelled' THEN o.id END) AS order_count,
         COALESCE(SUM(CASE WHEN p.status = 'Paid' THEN p.amount END), 0) AS spending,
         MAX(o.created_at) AS last_order_at
    FROM users u
    LEFT JOIN orders o ON o.user_id = u.id
    LEFT JOIN payments p ON p.order_id = o.id
   WHERE u.role = 'customer'
   GROUP BY u.id, u.name, u.email, u.phone, u.created_at, u.last_login_at
   ORDER BY spending DESC, u.created_at DESC`;

const mapCustomer = (c) => ({
  id: c.id,
  name: c.name,
  email: c.email,
  phone: c.phone || '-',
  registeredDate: toIso(c.created_at),
  lastLoginAt: toIso(c.last_login_at),
  lastOrderDate: toIso(c.last_order_at),
  orders: Number(c.order_count),
  spending: Number(c.spending),
});

const listCustomers = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(CUSTOMER_SQL);
  res.json({ customers: rows.map(mapCustomer) });
});

// =====================================================================
// REPORTS (all numbers come straight from the database)
// =====================================================================
async function overviewReport() {
  const [[books]] = await pool.query('SELECT COUNT(*) AS n FROM books');
  const [[orderTotal]] = await pool.query('SELECT COUNT(*) AS n FROM orders');
  const [[customers]] = await pool.query("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'");
  const [[paid]] = await pool.query("SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS revenue FROM payments WHERE status = 'Paid'");
  const [[pending]] = await pool.query("SELECT COUNT(*) AS n FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.status = 'Pending' AND o.order_status <> 'Cancelled'");
  const [[sold]] = await pool.query(
    `SELECT COALESCE(SUM(oi.quantity), 0) AS n FROM order_items oi
       JOIN payments p ON p.order_id = oi.order_id WHERE p.status = 'Paid'`
  );
  const [statusRows] = await pool.query('SELECT order_status, COUNT(*) AS n FROM orders GROUP BY order_status');
  const orderStatus = emptyStatusCounts();
  statusRows.forEach((r) => {
    orderStatus[r.order_status] = Number(r.n);
  });
  const [[inv]] = await pool.query(
    `SELECT SUM(stock > ?) AS available, SUM(stock BETWEEN 1 AND ?) AS low, SUM(stock = 0) AS sold_out FROM books`,
    [lowStockThreshold, lowStockThreshold]
  );
  const [grievRows] = await pool.query('SELECT status, COUNT(*) AS n FROM grievances GROUP BY status');
  const grievances = { total: 0, Pending: 0, 'In Progress': 0, Resolved: 0 };
  grievRows.forEach((r) => {
    grievances[r.status] = Number(r.n);
    grievances.total += Number(r.n);
  });

  const revenue = Number(paid.revenue);
  return {
    totals: { books: Number(books.n), orders: Number(orderTotal.n), customers: Number(customers.n), revenue },
    orderStatus,
    sales: {
      paidOrders: Number(paid.n),
      pendingPayments: Number(pending.n),
      booksSold: Number(sold.n),
      averageOrderValue: paid.n ? round2(revenue / Number(paid.n)) : 0,
    },
    inventory: { available: Number(inv.available || 0), low: Number(inv.low || 0), soldOut: Number(inv.sold_out || 0) },
    grievances,
  };
}

async function salesReport(range) {
  const r = rangeClause('p.verified_at', range);
  const base = `FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.status = 'Paid'${r.sql}`;

  const [[totals]] = await pool.query(`SELECT COUNT(*) AS paid_orders, COALESCE(SUM(p.amount), 0) AS revenue ${base}`, r.params);
  const [[sold]] = await pool.query(
    `SELECT COALESCE(SUM(oi.quantity), 0) AS n
       FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN payments p ON p.order_id = o.id
      WHERE p.status = 'Paid'${r.sql}`,
    r.params
  );
  const [daily] = await pool.query(
    `SELECT ${localDay('p.verified_at')} AS day, COUNT(*) AS orders, SUM(p.amount) AS revenue ${base} GROUP BY day ORDER BY day DESC`,
    r.params
  );
  const [byBook] = await pool.query(
    `SELECT oi.book_id, oi.book_name, MAX(oi.genre) AS genre, SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN payments p ON p.order_id = o.id
      WHERE p.status = 'Paid'${r.sql}
      GROUP BY oi.book_id, oi.book_name ORDER BY revenue DESC, quantity DESC`,
    r.params
  );
  const [byGenre] = await pool.query(
    `SELECT oi.genre, SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN payments p ON p.order_id = o.id
      WHERE p.status = 'Paid'${r.sql}
      GROUP BY oi.genre ORDER BY revenue DESC`,
    r.params
  );

  const revenue = Number(totals.revenue);
  return {
    summary: {
      paidOrders: Number(totals.paid_orders),
      revenue,
      booksSold: Number(sold.n),
      averageOrderValue: totals.paid_orders ? round2(revenue / Number(totals.paid_orders)) : 0,
    },
    daily: daily.map((d) => ({ date: new Date(d.day).toISOString().slice(0, 10), orders: Number(d.orders), revenue: Number(d.revenue) })),
    byBook: byBook.map((b) => ({ bookId: b.book_id || '-', name: b.book_name, genre: b.genre, quantity: Number(b.quantity), revenue: Number(b.revenue) })),
    byGenre: byGenre.map((g) => ({ genre: g.genre, quantity: Number(g.quantity), revenue: Number(g.revenue) })),
  };
}

async function paymentsReport(range) {
  const r = rangeClause('p.created_at', range);
  const [byStatus] = await pool.query(
    `SELECT p.status, COUNT(*) AS n, COALESCE(SUM(p.amount), 0) AS amount FROM payments p WHERE 1 = 1${r.sql} GROUP BY p.status`,
    r.params
  );
  const summary = { Pending: { count: 0, amount: 0 }, Paid: { count: 0, amount: 0 }, Failed: { count: 0, amount: 0 } };
  byStatus.forEach((s) => {
    summary[s.status] = { count: Number(s.n), amount: Number(s.amount) };
  });

  const [rows] = await pool.query(
    `SELECT p.reference, o.order_id, o.customer_name, o.customer_email, p.amount, p.method, p.status,
            p.transaction_id, p.created_at, p.verified_at
       FROM payments p JOIN orders o ON o.id = p.order_id
      WHERE 1 = 1${r.sql} ORDER BY p.created_at DESC, p.id DESC LIMIT 1000`,
    r.params
  );
  return {
    summary,
    rows: rows.map((p) => ({
      reference: p.reference,
      orderId: p.order_id,
      customer: p.customer_name,
      email: p.customer_email,
      amount: Number(p.amount),
      method: p.method,
      status: p.status,
      transactionId: p.transaction_id || '',
      date: toIso(p.created_at),
      verifiedAt: toIso(p.verified_at),
    })),
  };
}

async function customersReport() {
  const [rows] = await pool.query(CUSTOMER_SQL);
  const customers = rows.map(mapCustomer);
  return {
    summary: {
      totalCustomers: customers.length,
      withOrders: customers.filter((c) => c.orders > 0).length,
      totalSpending: round2(customers.reduce((s, c) => s + c.spending, 0)),
    },
    rows: customers.map((c) => ({ ...c, averageOrder: c.orders ? round2(c.spending / c.orders) : 0 })),
  };
}

async function inventoryReport() {
  const [rows] = await pool.query('SELECT id, name, author, genre, price, stock FROM books ORDER BY stock ASC, name ASC');
  const label = (stock) => (stock <= 0 ? 'Sold Out' : stock <= lowStockThreshold ? 'Low Stock' : 'Available');
  const mapped = rows.map((b) => ({
    id: b.id,
    name: b.name,
    author: b.author,
    genre: b.genre,
    price: Number(b.price),
    stock: Number(b.stock),
    status: label(Number(b.stock)),
    stockValue: round2(Number(b.price) * Number(b.stock)),
  }));
  return {
    summary: {
      titles: mapped.length,
      units: mapped.reduce((s, b) => s + b.stock, 0),
      stockValue: round2(mapped.reduce((s, b) => s + b.stockValue, 0)),
      available: mapped.filter((b) => b.status === 'Available').length,
      low: mapped.filter((b) => b.status === 'Low Stock').length,
      soldOut: mapped.filter((b) => b.status === 'Sold Out').length,
      lowStockThreshold,
    },
    rows: mapped,
  };
}

async function grievancesReport(range) {
  const r = rangeClause('g.created_at', range);
  const [byStatus] = await pool.query(`SELECT g.status, COUNT(*) AS n FROM grievances g WHERE 1 = 1${r.sql} GROUP BY g.status`, r.params);
  const [byCategory] = await pool.query(`SELECT g.category, COUNT(*) AS n FROM grievances g WHERE 1 = 1${r.sql} GROUP BY g.category ORDER BY n DESC`, r.params);
  const [rows] = await pool.query(
    `SELECT g.grievance_id, g.category, g.subject, g.status, g.created_at, g.responded_at,
            u.name AS customer_name, u.email AS customer_email, o.order_id AS order_public_id
       FROM grievances g JOIN users u ON u.id = g.user_id LEFT JOIN orders o ON o.id = g.order_id
      WHERE 1 = 1${r.sql} ORDER BY g.created_at DESC, g.id DESC LIMIT 1000`,
    r.params
  );
  const summary = { total: 0, Pending: 0, 'In Progress': 0, Resolved: 0 };
  byStatus.forEach((s) => {
    summary[s.status] = Number(s.n);
    summary.total += Number(s.n);
  });
  return {
    summary,
    byCategory: byCategory.map((c) => ({ category: c.category, count: Number(c.n) })),
    rows: rows.map((g) => ({
      id: g.grievance_id,
      customer: g.customer_name,
      email: g.customer_email,
      orderId: g.order_public_id || '',
      category: g.category,
      subject: g.subject,
      status: g.status,
      createdAt: toIso(g.created_at),
      respondedAt: toIso(g.responded_at),
    })),
  };
}

const report = asyncHandler(async (req, res) => {
  const range = dateRange(req.query);
  const builders = {
    overview: () => overviewReport(),
    sales: () => salesReport(range),
    payments: () => paymentsReport(range),
    customers: () => customersReport(),
    inventory: () => inventoryReport(),
    grievances: () => grievancesReport(range),
  };
  const data = await builders[req.params.type]();
  res.json({ type: req.params.type, generatedAt: new Date().toISOString(), from: req.query.from || null, to: req.query.to || null, ...data });
});

module.exports = {
  dashboard,
  listOrders,
  getOrder,
  updateOrderStatus,
  listPayments,
  verifyPayment,
  rejectPayment,
  listCustomers,
  report,
};
