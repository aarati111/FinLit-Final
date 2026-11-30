'use strict';
const config = require('../config/env');
const { pool, withTransaction } = require('../config/db');
const { HttpError, badRequest, notFound, conflict } = require('../utils/httpError');
const { round2, newOrderId, newPaymentReference, toIso, receiptNumberFor } = require('../utils/format');
const { likePattern } = require('../utils/sql');
const cartService = require('./cart.service');

const { maxQtyPerBook } = config.store;
const DELIVERY_FLOW = ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'];

const ORDER_SELECT = `
  SELECT o.id, o.order_id, o.user_id, o.customer_name, o.customer_email,
         o.delivery_name, o.delivery_phone, o.delivery_address, o.delivery_city, o.delivery_notes,
         o.subtotal, o.delivery_charge, o.total, o.order_status, o.created_at, o.updated_at,
         p.reference AS payment_reference, p.status AS payment_status, p.method AS payment_method,
         p.transaction_id AS payment_txn, p.submitted_at AS payment_submitted_at,
         p.verified_at AS payment_verified_at, p.admin_note AS payment_admin_note,
         (SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
    FROM orders o
    JOIN payments p ON p.order_id = o.id`;

// Field names match what the existing admin pages read (userName, email, orderDate, orderStatus, ...).
function mapOrder(row) {
  return {
    orderId: row.order_id,
    userName: row.customer_name,
    email: row.customer_email,
    phone: row.delivery_phone,
    orderDate: toIso(row.created_at),
    subtotal: Number(row.subtotal),
    deliveryCharge: Number(row.delivery_charge),
    total: Number(row.total),
    orderStatus: row.order_status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    paymentReference: row.payment_reference,
    itemCount: Number(row.item_count),
    delivery: {
      fullName: row.delivery_name,
      phone: row.delivery_phone,
      address: row.delivery_address,
      city: row.delivery_city,
      notes: row.delivery_notes || '',
    },
    payment: {
      reference: row.payment_reference,
      status: row.payment_status,
      method: row.payment_method,
      transactionId: row.payment_txn || '',
      submittedAt: toIso(row.payment_submitted_at),
      verifiedAt: toIso(row.payment_verified_at),
      adminNote: row.payment_admin_note || '',
    },
  };
}

const mapItem = (r) => ({
  bookId: r.book_id,
  id: r.book_id,
  name: r.book_name,
  author: r.author,
  genre: r.genre,
  price: Number(r.price),
  quantity: Number(r.quantity),
  lineTotal: Number(r.line_total),
});

async function attachItems(orders, rows) {
  if (!orders.length) return orders;
  const [items] = await pool.query(
    'SELECT order_id, book_id, book_name, author, genre, price, quantity, line_total FROM order_items WHERE order_id IN (?) ORDER BY id',
    [rows.map((r) => r.id)]
  );
  const byOrder = new Map();
  for (const item of items) {
    if (!byOrder.has(item.order_id)) byOrder.set(item.order_id, []);
    byOrder.get(item.order_id).push(mapItem(item));
  }
  return orders.map((o, i) => ({ ...o, items: byOrder.get(rows[i].id) || [] }));
}

/** Full order: summary + items + payment + tracking history + receipt (if issued). */
async function getOrderDetail(publicId, { userId = null } = {}) {
  const params = [publicId];
  let sql = `${ORDER_SELECT} WHERE o.order_id = ?`;
  if (userId !== null) {
    sql += ' AND o.user_id = ?';
    params.push(userId);
  }
  const [rows] = await pool.query(sql, params);
  if (!rows.length) throw notFound('Order not found.');

  const [order] = await attachItems([mapOrder(rows[0])], rows);
  const [history] = await pool.query(
    'SELECT status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id',
    [rows[0].id]
  );
  const [receipts] = await pool.query('SELECT receipt_number, issued_at FROM receipts WHERE order_id = ?', [rows[0].id]);

  return {
    ...order,
    history: history.map((h) => ({ status: h.status, note: h.note || '', date: toIso(h.created_at) })),
    receipt: receipts.length ? { receiptNumber: receipts[0].receipt_number, issuedAt: toIso(receipts[0].issued_at) } : null,
  };
}

async function listOrdersForUser(userId) {
  const [rows] = await pool.query(`${ORDER_SELECT} WHERE o.user_id = ? ORDER BY o.created_at DESC, o.id DESC LIMIT 200`, [userId]);
  return attachItems(rows.map(mapOrder), rows);
}

async function listOrdersForAdmin({ search = '', status = '', paymentStatus = '' } = {}) {
  const where = [];
  const params = [];
  if (search) {
    const like = likePattern(search);
    where.push('(o.order_id LIKE ? OR o.customer_name LIKE ? OR o.customer_email LIKE ? OR p.reference LIKE ?)');
    params.push(like, like, like, like);
  }
  if (status) {
    where.push('o.order_status = ?');
    params.push(status);
  }
  if (paymentStatus) {
    where.push('p.status = ?');
    params.push(paymentStatus);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await pool.query(`${ORDER_SELECT} ${clause} ORDER BY o.created_at DESC, o.id DESC LIMIT 1000`, params);
  return rows.map(mapOrder);
}

/**
 * Checkout. One transaction does everything or nothing:
 * lock the cart's books -> validate stock -> create order + items + payment record
 * -> reduce stock -> write the first tracking entry -> empty the cart.
 */
async function placeOrder(
  user,
  delivery,
  paymentMethod = 'Cash on Delivery'
) {
  const publicId = await withTransaction(async (conn) => {
    const [cartRows] = await conn.query(
      'SELECT book_id, quantity FROM cart_items WHERE user_id = ? ORDER BY book_id FOR UPDATE',
      [user.id]
    );
    if (!cartRows.length) throw badRequest('Your cart is empty.');

    // Lock book rows in a fixed order so two checkouts can never deadlock or oversell.
    const [books] = await conn.query(
      'SELECT id, name, author, genre, price, stock FROM books WHERE id IN (?) ORDER BY id FOR UPDATE',
      [cartRows.map((r) => r.book_id)]
    );
    const bookMap = new Map(books.map((b) => [b.id, b]));

    const issues = [];
    const lines = [];
    for (const row of cartRows) {
      const book = bookMap.get(row.book_id);
      const quantity = Number(row.quantity);
      if (!book) {
        issues.push({ bookId: row.book_id, name: row.book_id, message: 'A book in your cart is no longer available.' });
      } else if (Number(book.stock) <= 0) {
        issues.push({ bookId: book.id, name: book.name, message: `"${book.name}" is sold out.` });
      } else if (quantity > Number(book.stock)) {
        issues.push({ bookId: book.id, name: book.name, message: `Only ${book.stock} copy/copies of "${book.name}" are available.` });
      } else if (quantity > maxQtyPerBook) {
        issues.push({ bookId: book.id, name: book.name, message: `You can order at most ${maxQtyPerBook} copies of "${book.name}".` });
      } else {
        lines.push({ book, quantity, lineTotal: round2(Number(book.price) * quantity) });
      }
    }
    if (issues.length) {
      throw conflict('Some books in your cart are no longer available in the requested quantity.', { issues });
    }

    // Totals come from the locked database prices; the browser never sends a price.
    const subtotal = round2(lines.reduce((s, l) => s + l.lineTotal, 0));
    const deliveryCharge = cartService.deliveryFor(subtotal);
    const total = round2(subtotal + deliveryCharge);

    // Unique order id (retry on the very unlikely collision).
    let orderId = null;
    let orderRowId = null;
    for (let attempt = 0; attempt < 5 && orderRowId === null; attempt += 1) {
      orderId = newOrderId();
      try {
        const [result] = await conn.query(
          `INSERT INTO orders
             (order_id, user_id, customer_name, customer_email, delivery_name, delivery_phone,
              delivery_address, delivery_city, delivery_notes, subtotal, delivery_charge, total, order_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Processing')`,
          [orderId, user.id, user.name, user.email, delivery.fullName, delivery.phone, delivery.address,
           delivery.city, delivery.notes, subtotal, deliveryCharge, total]
        );
        orderRowId = result.insertId;
      } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY' || attempt === 4) throw error;
      }
    }

    await conn.query(
      'INSERT INTO order_items (order_id, book_id, book_name, author, genre, price, quantity, line_total) VALUES ?',
      [lines.map((l) => [orderRowId, l.book.id, l.book.name, l.book.author, l.book.genre, l.book.price, l.quantity, l.lineTotal])]
    );

    for (const l of lines) {
      const [upd] = await conn.query(
        'UPDATE books SET stock = stock - ?, updated_at = UTC_TIMESTAMP() WHERE id = ? AND stock >= ?',
        [l.quantity, l.book.id, l.quantity]
      );
      if (upd.affectedRows !== 1) throw conflict(`"${l.book.name}" just went out of stock. Please review your cart.`);
    }

    // Payment record: always starts as Pending. Only an administrator can change it to Paid.
    let paymentInserted = false;
    for (let attempt = 0; attempt < 5 && !paymentInserted; attempt += 1) {
      try {
        await conn.query(
          `INSERT INTO payments (reference, order_id, user_id, amount, method, status)
 VALUES (?, ?, ?, ?, ?, 'Pending')`,
[newPaymentReference(), orderRowId, user.id, total, paymentMethod]
        );
        paymentInserted = true;
      } catch (error) {
        if (error.code !== 'ER_DUP_ENTRY' || attempt === 4) throw error;
      }
    }

    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)',
      [orderRowId, 'Processing', 'Order placed. Waiting for payment.', user.id]
    );
    await conn.query('DELETE FROM cart_items WHERE user_id = ?', [user.id]);

    return orderId;
  });

  return getOrderDetail(publicId, { userId: user.id });
}

/** Put the stock of an order's items back (used for cancellations and rejected payments). */
async function restoreStock(conn, orderRowId) {
  const [items] = await conn.query('SELECT book_id, quantity FROM order_items WHERE order_id = ? AND book_id IS NOT NULL', [orderRowId]);
  for (const item of items) {
    await conn.query('UPDATE books SET stock = stock + ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [item.quantity, item.book_id]);
  }
}

/** A customer may cancel only while nothing has been paid or shipped. */
async function cancelOrderByCustomer(user, publicId) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT o.id, o.order_status, p.id AS payment_id, p.status AS payment_status
         FROM orders o JOIN payments p ON p.order_id = o.id
        WHERE o.order_id = ? AND o.user_id = ? FOR UPDATE`,
      [publicId, user.id]
    );
    if (!rows.length) throw notFound('Order not found.');
    const order = rows[0];
    if (order.order_status !== 'Processing' || order.payment_status !== 'Pending') {
      throw conflict('This order can no longer be cancelled because payment has already been handled.');
    }
    await restoreStock(conn, order.id);
    await conn.query("UPDATE orders SET order_status = 'Cancelled', updated_at = UTC_TIMESTAMP() WHERE id = ?", [order.id]);
    await conn.query(
      "UPDATE payments SET status = 'Failed', admin_note = 'Order cancelled by customer', updated_at = UTC_TIMESTAMP() WHERE id = ?",
      [order.payment_id]
    );
    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)',
      [order.id, 'Cancelled', 'Cancelled by the customer before payment.', user.id]
    );
  });
  return getOrderDetail(publicId, { userId: user.id });
}

/**
 * Admin delivery update. Rules:
 *  - nothing ships until the payment is verified as Paid,
 *  - the status only moves forward (Processing -> Shipped -> Out for Delivery -> Delivered),
 *  - cancelled orders cannot be changed.
 */
async function updateDeliveryStatus(admin, publicId, status, note) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT o.id, o.order_status, p.status AS payment_status
         FROM orders o JOIN payments p ON p.order_id = o.id
        WHERE o.order_id = ? FOR UPDATE`,
      [publicId]
    );
    if (!rows.length) throw notFound('Order not found.');
    const order = rows[0];

    if (order.order_status === 'Cancelled') throw conflict('This order was cancelled and cannot be updated.');
    if (order.order_status === 'Delivered') throw conflict('This order has already been delivered.');
    if (order.payment_status !== 'Paid') {
      throw conflict('Payment has not been verified yet. Verify the payment before shipping this order.');
    }
    if (DELIVERY_FLOW.indexOf(status) <= DELIVERY_FLOW.indexOf(order.order_status)) {
      throw conflict(`This order is already "${order.order_status}". Status can only move forward.`);
    }

    await conn.query('UPDATE orders SET order_status = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [status, order.id]);
    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)',
      [order.id, status, note || null, admin.id]
    );
  });
  return getOrderDetail(publicId);
}

/** Digital receipt built only from stored order + payment data. */
async function buildReceipt(user, publicId) {
  const order = await getOrderDetail(publicId, { userId: user.id });
  const [users] = await pool.query('SELECT name, email, phone FROM users WHERE id = ?', [user.id]);
  const buyer = users[0] || { name: order.userName, email: order.email, phone: '' };
  const isPaid = order.payment.status === 'Paid';

  return {
    receiptNumber: order.receipt ? order.receipt.receiptNumber : null,
    issuedAt: order.receipt ? order.receipt.issuedAt : null,
    isPaid,
    orderId: order.orderId,
    orderDate: order.orderDate,
    orderStatus: order.orderStatus,
    customer: { name: buyer.name, email: buyer.email, phone: buyer.phone || '' },
    delivery: order.delivery,
    items: order.items,
    subtotal: order.subtotal,
    deliveryCharge: order.deliveryCharge,
    total: order.total,
    payment: order.payment,
    merchantName: config.payment.merchantName,
  };
}

module.exports = {
  DELIVERY_FLOW,
  getOrderDetail,
  listOrdersForUser,
  listOrdersForAdmin,
  placeOrder,
  cancelOrderByCustomer,
  updateDeliveryStatus,
  buildReceipt,
  restoreStock,
  receiptNumberFor,
  HttpError,
};
