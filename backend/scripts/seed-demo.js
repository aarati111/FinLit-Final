'use strict';
// OPTIONAL demo data for trying the dashboards: 3 customers, orders in every state, complaints.
// Uses the same services as the API, so stock, history and receipts stay consistent.
//   npm run db:demo
// Demo customers all use the password below. Do NOT run this on a real/production database.
const config = require('../src/config/env');
const { pool } = require('../src/config/db');
const { hashPassword } = require('../src/controllers/auth.controller');
const cart = require('../src/services/cart.service');
const orders = require('../src/services/order.service');
const payments = require('../src/services/payment.service');

const DEMO_PASSWORD = 'Demo@12345';
const delivery = (name, phone, address) => ({ fullName: name, phone, address, city: 'Kathmandu', notes: null });

async function ensureCustomer(name, email, phone) {
  const [rows] = await pool.query('SELECT id, name, email FROM users WHERE email = ?', [email]);
  if (rows.length) return rows[0];
  const [r] = await pool.query("INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')", [
    name, email, phone, await hashPassword(DEMO_PASSWORD),
  ]);
  return { id: r.insertId, name, email };
}

async function buy(user, items, info) {
  await cart.clearCart(user.id);
  for (const [bookId, qty] of items) await cart.addItem(user.id, bookId, qty);
  return orders.placeOrder(user, info);
}

async function run() {
  if (config.isProduction) throw new Error('Refusing to add demo data when NODE_ENV=production.');
  const [[adminRow]] = await pool.query("SELECT id, name, email FROM users WHERE role = 'admin' LIMIT 1");
  if (!adminRow) throw new Error('Create the admin first: npm run db:admin');
  const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM users WHERE email LIKE '%@demo.finlit'");
  if (Number(n) > 0) { console.log('Demo data already present. Nothing to do.'); return; }

  const sita = await ensureCustomer('Sita Sharma', 'sita@demo.finlit', '9841000001');
  const ram = await ensureCustomer('Ram Thapa', 'ram@demo.finlit', '9841000002');
  const maya = await ensureCustomer('Maya Gurung', 'maya@demo.finlit', '9841000003');
  const verify = (o, txn) => payments.verifyPayment(adminRow, o.paymentReference, { transactionId: txn, amountReceived: o.total, note: 'Demo: matched in statement' });
  const ship = (o, s) => orders.updateDeliveryStatus(adminRow, o.orderId, s, null);

  // 1. delivered + paid
  let o = await buy(sita, [['BOOK001', 1], ['BOOK003', 2]], delivery('Sita Sharma', '9841000001', 'Lazimpat 5'));
  await payments.submitCustomerPayment(sita.id, o.orderId, { transactionId: 'DEMO-TXN-1001', note: null });
  await verify(o, 'DEMO-TXN-1001');
  await ship(o, 'Shipped'); await ship(o, 'Out for Delivery'); await ship(o, 'Delivered');

  // 2. paid, shipped
  o = await buy(ram, [['BOOK006', 1], ['BOOK002', 1]], delivery('Ram Thapa', '9841000002', 'Patan Dhoka 12'));
  await verify(o, 'DEMO-TXN-1002');
  await ship(o, 'Shipped');

  // 3. paid, processing
  o = await buy(maya, [['BOOK004', 1]], delivery('Maya Gurung', '9841000003', 'Bhaisepati 3'));
  await verify(o, 'DEMO-TXN-1003');

  // 4. customer paid, waiting for admin verification
  o = await buy(sita, [['BOOK005', 2]], delivery('Sita Sharma', '9841000001', 'Lazimpat 5'));
  await payments.submitCustomerPayment(sita.id, o.orderId, { transactionId: 'DEMO-TXN-1004', note: 'Paid via mobile banking' });

  // 5. nothing paid yet
  await buy(ram, [['BOOK008', 1]], delivery('Ram Thapa', '9841000002', 'Patan Dhoka 12'));

  // 6. rejected payment (order cancelled, stock restored)
  o = await buy(maya, [['BOOK007', 1]], delivery('Maya Gurung', '9841000003', 'Bhaisepati 3'));
  await payments.rejectPayment(adminRow, o.paymentReference, 'Demo: transaction not found');

  // complaints
  const [[first]] = await pool.query('SELECT id FROM orders WHERE user_id = ? ORDER BY id LIMIT 1', [sita.id]);
  await pool.query(
    "INSERT INTO grievances (grievance_id, user_id, order_id, category, subject, message, status, admin_response, responded_by, responded_at) VALUES ('GRV-DEMO-AAAA1', ?, ?, 'Delivery', 'Parcel arrived late', 'My order arrived two days after the promised date.', 'Resolved', 'Sorry for the delay. We have noted it with our courier.', ?, UTC_TIMESTAMP())",
    [sita.id, first.id, adminRow.id]
  );
  await pool.query(
    "INSERT INTO grievances (grievance_id, user_id, category, subject, message, status) VALUES ('GRV-DEMO-BBBB2', ?, 'Payment', 'Payment not confirmed', 'I paid through my bank app but the order still shows pending.', 'Pending')",
    [ram.id]
  );
  console.log(`Demo data added. Log in as sita@demo.finlit / ram@demo.finlit / maya@demo.finlit  (password: ${DEMO_PASSWORD})`);
}

run().catch((e) => { console.error(`Demo seed failed: ${e.message}`); process.exitCode = 1; }).finally(() => pool.end());
