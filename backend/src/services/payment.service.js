'use strict';
const QRCode = require('qrcode');
const config = require('../config/env');
const { pool, withTransaction } = require('../config/db');
const { notFound, conflict } = require('../utils/httpError');
const { toIso, receiptNumberFor, round2 } = require('../utils/format');
const { likePattern } = require('../utils/sql');
const { restoreStock } = require('./order.service');

const mapPayment = (r) => ({
  reference: r.reference,
  orderId: r.order_public_id,
  amount: Number(r.amount),
  method: r.method,
  status: r.status,
  date: toIso(r.created_at),
  userName: r.customer_name,
  email: r.customer_email,
  transactionId: r.transaction_id || '',
  payerNote: r.payer_note || '',
  submittedAt: toIso(r.submitted_at),
  amountReceived: r.amount_received === null ? null : Number(r.amount_received),
  verifiedAt: toIso(r.verified_at),
  adminNote: r.admin_note || '',
  orderStatus: r.order_status,
});

const PAYMENT_SELECT = `
  SELECT p.reference, p.amount, p.method, p.status, p.created_at, p.transaction_id, p.payer_note,
         p.submitted_at, p.amount_received, p.verified_at, p.admin_note,
         o.order_id AS order_public_id, o.customer_name, o.customer_email, o.order_status
    FROM payments p
    JOIN orders o ON o.id = p.order_id`;

/**
 * Payment details + QR for the customer's payment page.
 * If MERCHANT_QR_IMAGE is configured, that image is shown; otherwise a QR carrying the
 * order's payment details (merchant, reference, amount) is generated.
 */
async function getPaymentForCustomer(userId, orderPublicId) {
  const [rows] = await pool.query(`${PAYMENT_SELECT} WHERE o.order_id = ? AND o.user_id = ?`, [orderPublicId, userId]);
  if (!rows.length) throw notFound('Payment not found for this order.');
  const payment = mapPayment(rows[0]);

  let qr;
  if (config.payment.merchantQrImage) {
    qr = { source: 'merchant', imageUrl: config.payment.merchantQrImage };
  } else {
    const payload = [
      'FinLit payment',
      `Merchant: ${config.payment.merchantName}`,
      `Reference: ${payment.reference}`,
      `Order: ${payment.orderId}`,
      `Amount: Rs. ${payment.amount.toFixed(2)}`,
    ].join('\n');
    qr = { source: 'generated', imageUrl: await QRCode.toDataURL(payload, { margin: 1, width: 320, errorCorrectionLevel: 'M' }) };
  }

  return { payment, qr, merchantName: config.payment.merchantName };
}

/**
 * The customer reports that they paid and gives the transaction id from their bank/wallet.
 * This NEVER changes the status: it stays Pending until an administrator verifies it.
 */
async function submitCustomerPayment(userId, orderPublicId, { transactionId, note }) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT p.id, p.status, o.order_status
         FROM payments p JOIN orders o ON o.id = p.order_id
        WHERE o.order_id = ? AND o.user_id = ? FOR UPDATE`,
      [orderPublicId, userId]
    );
    if (!rows.length) throw notFound('Payment not found for this order.');
    const p = rows[0];
    if (p.order_status === 'Cancelled') throw conflict('This order was cancelled.');
    if (p.status === 'Paid') throw conflict('This payment has already been verified.');
    if (p.status === 'Failed') throw conflict('This payment was marked as failed. Please place a new order.');

    try {
      await conn.query(
        'UPDATE payments SET transaction_id = ?, payer_note = ?, submitted_at = UTC_TIMESTAMP(), updated_at = UTC_TIMESTAMP() WHERE id = ?',
        [transactionId, note, p.id]
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw conflict('That transaction ID has already been used for another payment.');
      throw error;
    }
  });
  return getPaymentForCustomer(userId, orderPublicId);
}

async function listPaymentsForAdmin({ search = '', status = '' } = {}) {
  const where = [];
  const params = [];
  if (search) {
    const like = likePattern(search);
    where.push('(p.reference LIKE ? OR o.order_id LIKE ? OR o.customer_name LIKE ? OR o.customer_email LIKE ? OR p.transaction_id LIKE ?)');
    params.push(like, like, like, like, like);
  }
  if (status) {
    where.push('p.status = ?');
    params.push(status);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await pool.query(`${PAYMENT_SELECT} ${clause} ORDER BY p.created_at DESC, p.id DESC LIMIT 1000`, params);
  return rows.map(mapPayment);
}

async function getPaymentForAdmin(reference) {
  const [rows] = await pool.query(`${PAYMENT_SELECT} WHERE p.reference = ?`, [reference]);
  if (!rows.length) throw notFound('Payment not found.');
  return mapPayment(rows[0]);
}

/**
 * Administrator confirms the money really arrived. This is the ONLY code path that sets
 * a payment to Paid. The admin must supply the transaction id and the amount actually
 * received, and the amount must equal what the order requires.
 */
async function verifyPayment(admin, reference, { transactionId, amountReceived, note }) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT p.id, p.amount, p.status, o.id AS order_row_id, o.order_id AS order_public_id, o.order_status
         FROM payments p JOIN orders o ON o.id = p.order_id
        WHERE p.reference = ? FOR UPDATE`,
      [reference]
    );
    if (!rows.length) throw notFound('Payment not found.');
    const p = rows[0];

    if (p.status === 'Paid') throw conflict('This payment is already verified.');
    if (p.status === 'Failed' || p.order_status === 'Cancelled') {
      throw conflict('This payment was rejected or the order was cancelled. It cannot be verified.');
    }
    if (round2(amountReceived) !== round2(p.amount)) {
      throw conflict(
        `Amount received (Rs. ${round2(amountReceived)}) does not match the amount due (Rs. ${round2(p.amount)}). ` +
          'Reject the payment or ask the customer to pay the correct amount.'
      );
    }

    try {
      await conn.query(
        `UPDATE payments
            SET status = 'Paid', transaction_id = ?, amount_received = ?, verified_by = ?,
                verified_at = UTC_TIMESTAMP(), admin_note = ?, updated_at = UTC_TIMESTAMP()
          WHERE id = ?`,
        [transactionId, round2(amountReceived), admin.id, note, p.id]
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw conflict('That transaction ID is already linked to another payment.');
      throw error;
    }

    await conn.query('INSERT INTO receipts (receipt_number, order_id, payment_id) VALUES (?, ?, ?)', [
      receiptNumberFor(p.order_public_id),
      p.order_row_id,
      p.id,
    ]);
    await conn.query(
      'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)',
      [p.order_row_id, p.order_status, 'Payment verified by the store.', admin.id]
    );
  });
  return getPaymentForAdmin(reference);
}

/** Administrator rejects a payment: it becomes Failed, the order is cancelled and stock returns. */
async function rejectPayment(admin, reference, note) {
  await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      `SELECT p.id, p.status, o.id AS order_row_id, o.order_status
         FROM payments p JOIN orders o ON o.id = p.order_id
        WHERE p.reference = ? FOR UPDATE`,
      [reference]
    );
    if (!rows.length) throw notFound('Payment not found.');
    const p = rows[0];
    if (p.status !== 'Pending') throw conflict(`This payment is already marked ${p.status}.`);

    await conn.query(
      `UPDATE payments SET status = 'Failed', verified_by = ?, verified_at = UTC_TIMESTAMP(),
              admin_note = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
      [admin.id, note, p.id]
    );
    if (p.order_status !== 'Cancelled') {
      await restoreStock(conn, p.order_row_id);
      await conn.query("UPDATE orders SET order_status = 'Cancelled', updated_at = UTC_TIMESTAMP() WHERE id = ?", [p.order_row_id]);
      await conn.query(
        'INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)',
        [p.order_row_id, 'Cancelled', `Payment rejected: ${note}`, admin.id]
      );
    }
  });
  return getPaymentForAdmin(reference);
}

module.exports = {
  getPaymentForCustomer,
  submitCustomerPayment,
  listPaymentsForAdmin,
  verifyPayment,
  rejectPayment,
};
