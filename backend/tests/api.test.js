'use strict';
// Integration tests: real Express app + real MySQL (a throw-away database named finlit_test).
//   npm test
process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'finlit_test';
process.env.BCRYPT_ROUNDS = '4';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-'.padEnd(48, 'x');
process.env.ADMIN_EMAIL = 'admin@test.local';
process.env.ADMIN_PASSWORD = 'Admin-Test-2026';
process.env.STORE_UTC_OFFSET_MINUTES = '0';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../src/config/env');

let server;
let base;
let pool;
let admin;

async function call(method, url, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
}

let counter = 0;
async function newCustomer(label = 'cust') {
  counter += 1;
  const email = `${label}${counter}@test.local`;
  const r = await call('POST', '/api/auth/register', {
    body: { name: `Test ${label} ${counter}`, email, phone: '9800000000', password: 'Passw0rd!x' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { token: r.data.token, user: r.data.user, email };
}
const delivery = { fullName: 'Test Buyer', phone: '9812345678', address: 'Baneshwor 10', city: 'Kathmandu', notes: '' };

async function stockOf(id) {
  const r = await call('GET', `/api/books/${id}`);
  return r.data.book.stock;
}
async function orderFor(c, bookId, qty) {
  await call('DELETE', '/api/cart', { token: c.token });
  const add = await call('POST', '/api/cart/items', { token: c.token, body: { bookId, quantity: qty } });
  assert.equal(add.status, 201, JSON.stringify(add.data));
  const o = await call('POST', '/api/orders', { token: c.token, body: { delivery } });
  assert.equal(o.status, 201, JSON.stringify(o.data));
  return o.data.order;
}
let txn = 0;
const verifyBody = (amount) => ({ transactionId: `TXN${Date.now()}${++txn}`, amountReceived: amount });

before(async () => {
  // fresh throw-away database from the real schema file
  const conn = await mysql.createConnection({
    host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password, multipleStatements: true,
  });
  const load = (f) => fs.readFileSync(path.join(__dirname, '..', 'database', f), 'utf8').replace(/finlit_db/g, 'finlit_test');
  await conn.query('DROP DATABASE IF EXISTS finlit_test');
  await conn.query(load('schema.sql'));
  await conn.query(load('sample-data.sql'));
  await conn.end();

  pool = require('../src/config/db').pool;
  await require('../scripts/seed-admin').seedAdmin();
  const app = require('../src/app');
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;

  const login = await call('POST', '/api/auth/admin/login', { body: { email: 'admin@test.local', password: 'Admin-Test-2026' } });
  assert.equal(login.status, 200);
  admin = login.data.token;
});

after(async () => {
  await new Promise((r) => server.close(r));
  await pool.end();
});

// ------------------------------------------------------------------ basics
test('health and unknown routes', async () => {
  assert.equal((await call('GET', '/api/health')).status, 200);
  assert.equal((await call('GET', '/api/nope')).status, 404);
});

test('security headers are present and x-powered-by is hidden', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.ok(res.headers.get('x-content-type-options'));
  assert.equal(res.headers.get('x-powered-by'), null);
});

// -------------------------------------------------------------------- auth
test('register validates input, rejects duplicates, never returns the password hash', async () => {
  const bad = await call('POST', '/api/auth/register', { body: { name: 'A', email: 'nope', phone: 'x', password: 'short' } });
  assert.equal(bad.status, 400);
  assert.ok(bad.data.errors.length >= 3);

  const weak = await call('POST', '/api/auth/register', { body: { name: 'Weak Pw', email: 'weak@test.local', phone: '9800000000', password: 'allletters' } });
  assert.equal(weak.status, 400);

  const c = await newCustomer('reg');
  assert.equal(c.user.role, 'customer');
  assert.equal(JSON.stringify(c).includes('password'), false);

  const dup = await call('POST', '/api/auth/register', { body: { name: 'Dup', email: c.email.toUpperCase(), phone: '9800000000', password: 'Passw0rd!x' } });
  assert.equal(dup.status, 409);

  const [[row]] = await pool.query('SELECT password_hash FROM users WHERE email = ?', [c.email]);
  assert.match(row.password_hash, /^\$2[aby]\$/); // bcrypt, not plain text
});

test('login: wrong password is generic, roles are separated, session validates and logout revokes the token', async () => {
  const c = await newCustomer('login');
  const wrong = await call('POST', '/api/auth/login', { body: { email: c.email, password: 'WrongPass1' } });
  const unknown = await call('POST', '/api/auth/login', { body: { email: 'ghost@test.local', password: 'WrongPass1' } });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.data.message, unknown.data.message);

  const asAdminOnCustomerDoor = await call('POST', '/api/auth/login', { body: { email: 'admin@test.local', password: 'Admin-Test-2026' } });
  assert.equal(asAdminOnCustomerDoor.status, 403);
  const customerOnAdminDoor = await call('POST', '/api/auth/admin/login', { body: { email: c.email, password: 'Passw0rd!x' } });
  assert.equal(customerOnAdminDoor.status, 403);

  const ok = await call('POST', '/api/auth/login', { body: { email: c.email, password: 'Passw0rd!x' } });
  assert.equal(ok.status, 200);
  const token = ok.data.token;
  assert.equal((await call('GET', '/api/auth/me', { token })).data.user.email, c.email);
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
  assert.equal((await call('GET', '/api/auth/me', { token: token.slice(0, -3) + 'abc' })).status, 401);

  assert.equal((await call('POST', '/api/auth/logout', { token })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', { token })).status, 401, 'revoked token must stop working');
});

test('account locks after repeated wrong passwords', async () => {
  const c = await newCustomer('lock');
  for (let i = 0; i < 5; i += 1) {
    assert.equal((await call('POST', '/api/auth/login', { body: { email: c.email, password: 'Bad-password1' } })).status, 401);
  }
  const locked = await call('POST', '/api/auth/login', { body: { email: c.email, password: 'Passw0rd!x' } });
  assert.equal(locked.status, 429);
});

test('role-based access control', async () => {
  const c = await newCustomer('rbac');
  for (const url of ['/api/admin/dashboard', '/api/admin/orders', '/api/admin/payments', '/api/admin/customers', '/api/admin/grievances', '/api/admin/reports/sales']) {
    assert.equal((await call('GET', url, { token: c.token })).status, 403, url);
    assert.equal((await call('GET', url)).status, 401, url);
  }
  assert.equal((await call('GET', '/api/cart', { token: admin })).status, 403, 'admin cannot use the shopping cart');
  assert.equal((await call('GET', '/api/orders', { token: admin })).status, 403);
});

// ------------------------------------------------------------------- books
test('books: public list, search by name/author/category, detail, 404', async () => {
  const all = await call('GET', '/api/books');
  assert.equal(all.status, 200);
  assert.ok(all.data.books.length >= 8);
  const b = all.data.books.find((x) => x.id === 'BOOK001');
  assert.deepEqual(Object.keys(b).sort(), ['author', 'description', 'genre', 'id', 'image', 'language', 'name', 'pages', 'price', 'publicationYear', 'stock'].sort());
  assert.equal(typeof b.price, 'number');

  assert.ok((await call('GET', '/api/books?search=brown')).data.books.some((x) => x.id === 'BOOK002'), 'by author');
  assert.ok((await call('GET', '/api/books?search=insurance')).data.books.some((x) => x.id === 'BOOK004'), 'by name/genre');
  const cat = await call('GET', '/api/books?category=Saving');
  assert.ok(cat.data.books.length >= 2 && cat.data.books.every((x) => x.genre === 'Saving'));
  assert.equal((await call('GET', '/api/books?search=%25')).data.books.length, 0, 'LIKE wildcards are escaped');
  assert.equal((await call('GET', '/api/books/categories')).data.categories.includes('Banking'), true);
  assert.equal((await call('GET', '/api/books/BOOK001')).data.book.name, 'Personal Finance for Beginners');
  assert.equal((await call('GET', '/api/books/NOPE')).status, 404);
});

test('books: only admins can add, edit, delete; input is validated', async () => {
  const c = await newCustomer('bk');
  const payload = { name: 'Test Book', author: 'Tester', genre: 'Testing', price: 300, stock: 4 };
  assert.equal((await call('POST', '/api/books', { body: payload })).status, 401);
  assert.equal((await call('POST', '/api/books', { token: c.token, body: payload })).status, 403);
  assert.equal((await call('POST', '/api/books', { token: admin, body: { ...payload, price: -5 } })).status, 400);
  assert.equal((await call('POST', '/api/books', { token: admin, body: { ...payload, image: 'javascript:alert(1)' } })).status, 400);

  const created = await call('POST', '/api/books', { token: admin, body: payload });
  assert.equal(created.status, 201);
  assert.match(created.data.book.id, /^BOOK\d{3}$/);
  const id = created.data.book.id;

  const upd = await call('PUT', `/api/books/${id}`, { token: admin, body: { ...payload, price: 350, stock: 9, pages: 120, publicationYear: 2025 } });
  assert.equal(upd.data.book.price, 350);
  assert.equal(upd.data.book.stock, 9);
  assert.equal((await call('PUT', '/api/books/NOPE1', { token: admin, body: payload })).status, 404);

  assert.equal((await call('DELETE', `/api/books/${id}`, { token: c.token })).status, 403);
  assert.equal((await call('DELETE', `/api/books/${id}`, { token: admin })).status, 200);
  assert.equal((await call('GET', `/api/books/${id}`)).status, 404);
});

// -------------------------------------------------------------------- cart
test('cart: add, stock limits, quantity update/clamp, remove, delivery charge rule', async () => {
  const c = await newCustomer('cart');
  let r = await call('POST', '/api/cart/items', { token: c.token, body: { bookId: 'BOOK003', quantity: 1 } }); // Rs 450
  assert.equal(r.status, 201);
  assert.equal(r.data.cart.subtotal, 450);
  assert.equal(r.data.cart.deliveryCharge, 100, 'below Rs 1000 -> delivery charged');
  assert.equal(r.data.cart.total, 550);
  assert.equal(r.data.cart.items[0].id, 'BOOK003');

  r = await call('POST', '/api/cart/items', { token: c.token, body: { bookId: 'BOOK003', quantity: 2 } });
  assert.equal(r.data.cart.items[0].quantity, 3);
  assert.equal(r.data.cart.subtotal, 1350);
  assert.equal(r.data.cart.deliveryCharge, 0, 'Rs 1000 or more -> free delivery');

  const stock = await stockOf('BOOK006'); // Rs 800, stock 5
  r = await call('POST', '/api/cart/items', { token: c.token, body: { bookId: 'BOOK006', quantity: stock + 1 } });
  assert.equal(r.status, 409);
  assert.match(r.data.message, /Only \d+ copy/);
  assert.equal((await call('POST', '/api/cart/items', { token: c.token, body: { bookId: 'NOPE' } })).status, 404);
  assert.equal((await call('POST', '/api/cart/items', { token: c.token, body: { bookId: 'BOOK006', quantity: 0 } })).status, 400);

  r = await call('PUT', '/api/cart/items/BOOK003', { token: c.token, body: { quantity: 999 } });
  assert.equal(r.status, 200);
  assert.ok(r.data.notice, 'clamped with a notice');
  assert.ok(r.data.cart.items[0].quantity <= 10);
  r = await call('PUT', '/api/cart/items/BOOK003', { token: c.token, body: { quantity: 2 } });
  assert.equal(r.data.cart.items[0].quantity, 2);
  assert.equal((await call('PUT', '/api/cart/items/BOOK001', { token: c.token, body: { quantity: 1 } })).status, 404);

  r = await call('POST', '/api/cart/buy-now', { token: c.token, body: { bookId: 'BOOK001', quantity: 2 } });
  assert.deepEqual(r.data.cart.items.map((i) => i.id), ['BOOK001'], 'buy-now replaces the cart');

  r = await call('DELETE', '/api/cart/items/BOOK001', { token: c.token });
  assert.equal(r.data.cart.items.length, 0);
  assert.equal(r.data.cart.deliveryCharge, 0);
  assert.equal((await call('POST', '/api/cart/validate', { token: c.token })).status, 409, 'empty cart cannot be validated');
});

test('cart self-heals when stock drops or a book is deleted', async () => {
  const c = await newCustomer('heal');
  const made = await call('POST', '/api/books', { token: admin, body: { name: 'Heal Book', author: 'Heal Au', genre: 'Heal', price: 100, stock: 5 } });
  const id = made.data.book.id;
  await call('POST', '/api/cart/items', { token: c.token, body: { bookId: id, quantity: 4 } });
  await call('PUT', `/api/books/${id}`, { token: admin, body: { name: 'Heal Book', author: 'Heal Au', genre: 'Heal', price: 100, stock: 2 } });
  let cart = (await call('GET', '/api/cart', { token: c.token })).data.cart;
  assert.equal(cart.items[0].quantity, 2);
  assert.equal(cart.adjusted, true);
  assert.equal((await call('POST', '/api/cart/validate', { token: c.token })).status, 200);

  await call('DELETE', `/api/books/${id}`, { token: admin });
  cart = (await call('GET', '/api/cart', { token: c.token })).data.cart;
  assert.equal(cart.items.length, 0);
});

// --------------------------------------------------------- checkout / orders
test('checkout: validation, transactional order, server-side totals, stock reduced, cart emptied', async () => {
  const c = await newCustomer('co');
  assert.equal((await call('POST', '/api/orders', { token: c.token, body: { delivery } })).status, 400, 'empty cart');

  await call('POST', '/api/cart/items', { token: c.token, body: { bookId: 'BOOK001', quantity: 1 } }); // 500
  assert.equal((await call('POST', '/api/orders', { token: c.token, body: { delivery: { ...delivery, phone: 'abc' } } })).status, 400);
  assert.equal((await call('POST', '/api/orders', { token: c.token, body: { delivery: { ...delivery, address: '' } } })).status, 400);

  const before = await stockOf('BOOK001');
  const res = await call('POST', '/api/orders', { token: c.token, body: { delivery, total: 1, price: 1 } }); // client "price" ignored
  assert.equal(res.status, 201, JSON.stringify(res.data));
  const o = res.data.order;
  assert.match(o.orderId, /^FL-\d{8}-[A-Z0-9]{5}$/);
  assert.equal(o.subtotal, 500);
  assert.equal(o.deliveryCharge, 100);
  assert.equal(o.total, 600);
  assert.equal(o.orderStatus, 'Processing');
  assert.equal(o.paymentStatus, 'Pending');
  assert.match(o.paymentReference, /^PAY-\d{8}-[A-Z0-9]{8}$/);
  assert.equal(o.items[0].name, 'Personal Finance for Beginners');
  assert.equal(o.delivery.city, 'Kathmandu');
  assert.equal(await stockOf('BOOK001'), before - 1);
  assert.equal((await call('GET', '/api/cart', { token: c.token })).data.cart.items.length, 0);

  const hist = (await call('GET', `/api/orders/${o.orderId}`, { token: c.token })).data.order.history;
  assert.equal(hist[0].status, 'Processing');

  const list = await call('GET', '/api/orders', { token: c.token });
  assert.equal(list.data.orders.length, 1);
  assert.equal(list.data.orders[0].items.length, 1);

  const other = await newCustomer('other');
  assert.equal((await call('GET', `/api/orders/${o.orderId}`, { token: other.token })).status, 404, 'cannot see someone else\'s order');
  assert.equal((await call('GET', `/api/orders/${o.orderId}/receipt`, { token: other.token })).status, 404);
});

test('two customers cannot both buy the last copy (no overselling)', async () => {
  const made = await call('POST', '/api/books', { token: admin, body: { name: 'Last Copy', author: 'Rare Au', genre: 'Rare', price: 900, stock: 1 } });
  const id = made.data.book.id;
  const a = await newCustomer('race');
  const b = await newCustomer('race');
  await call('POST', '/api/cart/items', { token: a.token, body: { bookId: id, quantity: 1 } });
  await call('POST', '/api/cart/items', { token: b.token, body: { bookId: id, quantity: 1 } });

  const [ra, rb] = await Promise.all([
    call('POST', '/api/orders', { token: a.token, body: { delivery } }),
    call('POST', '/api/orders', { token: b.token, body: { delivery } }),
  ]);
  assert.deepEqual([ra.status, rb.status].sort(), [201, 409]);
  const loser = ra.status === 409 ? ra : rb;
  assert.ok(loser.data.issues.length >= 1);
  assert.equal(await stockOf(id), 0);
  const [[{ n }]] = await pool.query("SELECT COUNT(*) n FROM order_items WHERE book_id = ?", [id]);
  assert.equal(Number(n), 1);
});

// ------------------------------------------------ payment + receipt + delivery
test('payment: QR record, customer proof stays Pending, only an admin can verify, receipt uses real data', async () => {
  const c = await newCustomer('pay');
  const o = await orderFor(c, 'BOOK002', 2); // 1300 -> free delivery
  assert.equal(o.total, 1300);

  const info = await call('GET', `/api/orders/${o.orderId}/payment`, { token: c.token });
  assert.equal(info.status, 200);
  assert.equal(info.data.payment.status, 'Pending');
  assert.equal(info.data.payment.amount, 1300);
  assert.match(info.data.qr.imageUrl, /^data:image\/png;base64,/);

  const proof = await call('POST', `/api/orders/${o.orderId}/payment`, { token: c.token, body: { transactionId: 'BANK-777-ABC', note: 'paid by mobile banking' } });
  assert.equal(proof.status, 200);
  assert.equal(proof.data.payment.status, 'Pending', 'customer proof must NOT mark the payment as paid');
  assert.equal(proof.data.payment.transactionId, 'BANK-777-ABC');
  assert.ok(proof.data.payment.submittedAt);
  assert.equal((await call('POST', `/api/orders/${o.orderId}/payment`, { token: c.token, body: { transactionId: '' } })).status, 400);

  // the same bank transaction cannot be attached to a second order
  const c2 = await newCustomer('pay');
  const o2 = await orderFor(c2, 'BOOK003', 1);
  const dup = await call('POST', `/api/orders/${o2.orderId}/payment`, { token: c2.token, body: { transactionId: 'BANK-777-ABC' } });
  assert.equal(dup.status, 409);

  // receipt before verification is provisional
  let rc = (await call('GET', `/api/orders/${o.orderId}/receipt`, { token: c.token })).data.receipt;
  assert.equal(rc.isPaid, false);
  assert.equal(rc.receiptNumber, null);

  // customers cannot verify; admin must give the right amount
  const ref = o.paymentReference;
  assert.equal((await call('POST', `/api/admin/payments/${ref}/verify`, { token: c.token, body: verifyBody(1300) })).status, 403);
  assert.equal((await call('POST', `/api/admin/payments/${ref}/verify`, { token: admin, body: verifyBody(1000) })).status, 409, 'wrong amount');
  assert.equal((await call('POST', `/api/admin/payments/${ref}/verify`, { token: admin, body: { amountReceived: 1300 } })).status, 400, 'transaction id required');
  assert.equal((await call('GET', `/api/orders/${o.orderId}/payment`, { token: c.token })).data.payment.status, 'Pending');

  const ok = await call('POST', `/api/admin/payments/${ref}/verify`, { token: admin, body: { transactionId: 'BANK-777-ABC', amountReceived: 1300, note: 'seen in statement' } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal(ok.data.payment.status, 'Paid');
  assert.ok(ok.data.payment.verifiedAt);
  assert.equal((await call('POST', `/api/admin/payments/${ref}/verify`, { token: admin, body: verifyBody(1300) })).status, 409, 'cannot verify twice');
  assert.equal((await call('POST', `/api/orders/${o.orderId}/cancel`, { token: c.token })).status, 409, 'cannot cancel once paid');

  rc = (await call('GET', `/api/orders/${o.orderId}/receipt`, { token: c.token })).data.receipt;
  assert.equal(rc.isPaid, true);
  assert.match(rc.receiptNumber, /^RCT-\d{8}-[A-Z0-9]{5}$/);
  assert.equal(rc.orderId, o.orderId);
  assert.equal(rc.items[0].name, 'Introduction to Investment');
  assert.equal(rc.items[0].quantity, 2);
  assert.equal(rc.items[0].lineTotal, 1300);
  assert.equal(rc.total, 1300);
  assert.equal(rc.payment.reference, ref);
  assert.equal(rc.customer.email, c.email);

  return { c, o };
});

test('delivery tracking: blocked until paid, forward-only, full history, customer cannot change it', async () => {
  const c = await newCustomer('trk');
  const o = await orderFor(c, 'BOOK005', 1);
  const url = `/api/admin/orders/${o.orderId}/status`;

  assert.equal((await call('PATCH', url, { token: admin, body: { status: 'Shipped' } })).status, 409, 'unpaid orders cannot ship');
  await call('POST', `/api/admin/payments/${o.paymentReference}/verify`, { token: admin, body: verifyBody(o.total) });

  assert.equal((await call('PATCH', url, { token: c.token, body: { status: 'Shipped' } })).status, 403);
  assert.equal((await call('PATCH', url, { token: admin, body: { status: 'Teleported' } })).status, 400);
  assert.equal((await call('PATCH', url, { token: admin, body: { status: 'Shipped', note: 'Handed to courier' } })).status, 200);
  assert.equal((await call('PATCH', url, { token: admin, body: { status: 'Processing' } })).status, 409, 'cannot go backwards');
  assert.equal((await call('PATCH', url, { token: admin, body: { status: 'Out for Delivery' } })).status, 200);
  const done = await call('PATCH', url, { token: admin, body: { status: 'Delivered' } });
  assert.equal(done.data.order.orderStatus, 'Delivered');
  assert.equal((await call('PATCH', url, { token: admin, body: { status: 'Delivered' } })).status, 409);

  const mine = (await call('GET', `/api/orders/${o.orderId}`, { token: c.token })).data.order;
  assert.deepEqual(mine.history.map((h) => h.status), ['Processing', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered']);
  assert.equal(mine.history[2].note, 'Handed to courier');
  assert.ok(mine.receipt);
});

test('rejecting a payment cancels the order and restores stock; customer cancel restores stock too', async () => {
  const c = await newCustomer('rej');
  const start = await stockOf('BOOK007');
  const o = await orderFor(c, 'BOOK007', 3);
  assert.equal(await stockOf('BOOK007'), start - 3);

  assert.equal((await call('POST', `/api/admin/payments/${o.paymentReference}/reject`, { token: admin, body: { note: '' } })).status, 400, 'reason required');
  const rej = await call('POST', `/api/admin/payments/${o.paymentReference}/reject`, { token: admin, body: { note: 'No such transaction found' } });
  assert.equal(rej.status, 200);
  assert.equal(rej.data.payment.status, 'Failed');
  assert.equal(await stockOf('BOOK007'), start);
  const after = (await call('GET', `/api/orders/${o.orderId}`, { token: c.token })).data.order;
  assert.equal(after.orderStatus, 'Cancelled');
  assert.equal((await call('POST', `/api/admin/payments/${o.paymentReference}/verify`, { token: admin, body: verifyBody(o.total) })).status, 409);
  assert.equal((await call('PATCH', `/api/admin/orders/${o.orderId}/status`, { token: admin, body: { status: 'Shipped' } })).status, 409);

  const o2 = await orderFor(c, 'BOOK007', 2);
  assert.equal(await stockOf('BOOK007'), start - 2);
  const cancelled = await call('POST', `/api/orders/${o2.orderId}/cancel`, { token: c.token });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.data.order.orderStatus, 'Cancelled');
  assert.equal(cancelled.data.order.paymentStatus, 'Failed');
  assert.equal(await stockOf('BOOK007'), start);
});

test('order history survives deleting the book', async () => {
  const c = await newCustomer('del');
  const made = await call('POST', '/api/books', { token: admin, body: { name: 'Doomed Book', author: 'Gone Au', genre: 'Gone', price: 250, stock: 3 } });
  const o = await orderFor(c, made.data.book.id, 2);
  assert.equal((await call('DELETE', `/api/books/${made.data.book.id}`, { token: admin })).status, 200);
  const kept = (await call('GET', `/api/orders/${o.orderId}`, { token: c.token })).data.order;
  assert.equal(kept.items[0].name, 'Doomed Book');
  assert.equal(kept.items[0].lineTotal, 500);
});

// -------------------------------------------------------------- grievances
test('grievances: customer submits/views own, admin sees all, responds; status-only update keeps the response', async () => {
  const c = await newCustomer('gr');
  const other = await newCustomer('gr');
  const o = await orderFor(c, 'BOOK008', 1);

  assert.equal((await call('POST', '/api/grievances', { token: c.token, body: { category: 'Order', subject: 'Hi', message: 'short' } })).status, 400);
  assert.equal((await call('POST', '/api/grievances', { token: c.token, body: { category: 'Hacking', subject: 'Valid subject', message: 'A long enough message' } })).status, 400);
  assert.equal((await call('POST', '/api/grievances', { token: other.token, body: { category: 'Order', subject: 'Not mine', message: 'Order that is not mine', orderId: o.orderId } })).status, 400);

  const made = await call('POST', '/api/grievances', { token: c.token, body: { category: 'Delivery', subject: 'Late delivery', message: 'My parcel has not arrived yet.', orderId: o.orderId } });
  assert.equal(made.status, 201);
  const g = made.data.grievance;
  assert.match(g.id, /^GRV-\d{8}-[A-Z0-9]{5}$/);
  assert.equal(g.status, 'Pending');
  assert.equal(g.orderId, o.orderId);

  assert.equal((await call('GET', '/api/grievances', { token: c.token })).data.grievances.length, 1);
  assert.equal((await call('GET', '/api/grievances', { token: other.token })).data.grievances.length, 0, 'customers only see their own');
  assert.equal((await call('GET', `/api/grievances/${g.id}`, { token: other.token })).status, 404);
  assert.ok((await call('GET', '/api/admin/grievances', { token: admin })).data.grievances.some((x) => x.id === g.id));
  assert.equal((await call('GET', '/api/admin/grievances?status=Resolved', { token: admin })).data.grievances.some((x) => x.id === g.id), false);

  const url = `/api/admin/grievances/${g.id}`;
  assert.equal((await call('PATCH', url, { token: c.token, body: { status: 'Resolved', response: 'x' } })).status, 403);
  assert.equal((await call('PATCH', url, { token: admin, body: { status: 'Resolved' } })).status, 400, 'resolving needs a response');
  const prog = await call('PATCH', url, { token: admin, body: { status: 'In Progress', response: 'We are checking with the courier.' } });
  assert.equal(prog.data.grievance.status, 'In Progress');
  const statusOnly = await call('PATCH', url, { token: admin, body: { status: 'Pending' } });
  assert.equal(statusOnly.data.grievance.response, 'We are checking with the courier.', 'response preserved');

  const mine = (await call('GET', `/api/grievances/${g.id}`, { token: c.token })).data.grievance;
  assert.equal(mine.response, 'We are checking with the courier.');
  assert.ok(mine.respondedAt);
  const res = await call('PATCH', url, { token: admin, body: { status: 'Resolved', response: 'Parcel delivered today.' } });
  assert.equal(res.data.grievance.status, 'Resolved');
});

// ------------------------------------------------- dashboard and reports
test('dashboard and reports reflect only real, verified database data', async () => {
  // Fresh known state: look at DB truth and compare with the API.
  const [[paid]] = await pool.query("SELECT COALESCE(SUM(amount),0) rev, COUNT(*) n FROM payments WHERE status='Paid'");
  const [[ords]] = await pool.query('SELECT COUNT(*) n FROM orders');
  const [[custs]] = await pool.query("SELECT COUNT(*) n FROM users WHERE role='customer'");
  const [[bks]] = await pool.query('SELECT COUNT(*) n FROM books');
  const [[low]] = await pool.query('SELECT COUNT(*) n FROM books WHERE stock <= 5');

  const d = (await call('GET', '/api/admin/dashboard', { token: admin })).data;
  assert.equal(d.totals.revenue, Number(paid.rev));
  assert.equal(d.totals.orders, Number(ords.n));
  assert.equal(d.totals.customers, Number(custs.n));
  assert.equal(d.totals.books, Number(bks.n));
  assert.equal(d.totals.lowStockBooks, Number(low.n));
  assert.ok(d.totals.revenue > 0);
  assert.ok(d.recentOrders.length > 0 && d.recentOrders.length <= 5);
  assert.ok(d.lowStockBooks.every((b) => b.stock <= 5));
  assert.equal(Object.values(d.orderStatus).reduce((a, b) => a + b, 0), Number(ords.n));
  assert.ok(d.orderStatus.Delivered >= 1 && d.orderStatus.Cancelled >= 1);

  // unpaid QR orders are NOT revenue
  const [[pendingAmt]] = await pool.query("SELECT COALESCE(SUM(amount),0) a FROM payments WHERE status='Pending'");
  assert.ok(Number(pendingAmt.a) > 0);
  assert.ok(d.totals.revenue < Number(paid.rev) + Number(pendingAmt.a));

  const ov = (await call('GET', '/api/admin/reports/overview', { token: admin })).data;
  assert.equal(ov.sales.paidOrders, Number(paid.n));
  assert.equal(ov.grievances.total >= 1, true);

  const sales = (await call('GET', '/api/admin/reports/sales', { token: admin })).data;
  assert.equal(sales.summary.revenue, Number(paid.rev));
  assert.equal(sales.daily.reduce((s, x) => s + x.revenue, 0), Number(paid.rev));
  const [[lines]] = await pool.query("SELECT COALESCE(SUM(oi.line_total),0) t FROM order_items oi JOIN payments p ON p.order_id = oi.order_id WHERE p.status = 'Paid'");
  assert.equal(sales.byBook.reduce((s, x) => s + x.revenue, 0), Number(lines.t), 'per-book revenue equals paid line totals');
  assert.ok(sales.summary.booksSold >= 1);

  const today = new Date().toISOString().slice(0, 10);
  const none = (await call('GET', '/api/admin/reports/sales?from=2000-01-01&to=2000-01-02', { token: admin })).data;
  assert.equal(none.summary.revenue, 0);
  const todays = (await call('GET', `/api/admin/reports/sales?from=${today}&to=${today}`, { token: admin })).data;
  assert.equal(todays.summary.revenue, Number(paid.rev));

  const pay = (await call('GET', '/api/admin/reports/payments', { token: admin })).data;
  assert.equal(pay.summary.Paid.amount, Number(paid.rev));
  assert.ok(pay.summary.Failed.count >= 1 && pay.rows.length > 0);

  const cu = (await call('GET', '/api/admin/reports/customers', { token: admin })).data;
  assert.equal(cu.summary.totalCustomers, Number(custs.n));
  assert.equal(cu.summary.totalSpending, Number(paid.rev));

  const inv = (await call('GET', '/api/admin/reports/inventory', { token: admin })).data;
  assert.equal(inv.summary.titles, Number(bks.n));
  assert.equal(inv.summary.available + inv.summary.low + inv.summary.soldOut, Number(bks.n));

  const gr = (await call('GET', '/api/admin/reports/grievances', { token: admin })).data;
  assert.ok(gr.summary.total >= 1 && gr.rows.length >= 1);
  assert.equal((await call('GET', '/api/admin/reports/secrets', { token: admin })).status, 400);
  assert.equal((await call('GET', '/api/admin/reports/sales?from=nonsense', { token: admin })).status, 400);

  const custList = (await call('GET', '/api/admin/customers', { token: admin })).data.customers;
  assert.equal(custList.length, Number(custs.n));
  assert.ok(custList.every((c) => c.email && 'orders' in c && 'spending' in c && c.registeredDate));
  assert.equal(JSON.stringify(custList).includes('password'), false);

  const orders = (await call('GET', '/api/admin/orders?status=Delivered', { token: admin })).data.orders;
  assert.ok(orders.length >= 1 && orders.every((o) => o.orderStatus === 'Delivered'));
  const pays = (await call('GET', '/api/admin/payments?status=Failed', { token: admin })).data.payments;
  assert.ok(pays.length >= 1 && pays.every((p) => p.status === 'Failed'));
  assert.ok((await call('GET', '/api/admin/payments?search=BANK-777', { token: admin })).data.payments.length === 1);
});
