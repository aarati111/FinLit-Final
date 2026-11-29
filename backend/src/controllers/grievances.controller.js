'use strict';
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { notFound, badRequest } = require('../utils/httpError');
const { newGrievanceId, toIso } = require('../utils/format');
const { likePattern } = require('../utils/sql');

const SELECT = `
  SELECT g.grievance_id, g.category, g.subject, g.message, g.status, g.admin_response,
         g.responded_at, g.created_at, g.updated_at,
         o.order_id AS order_public_id, u.name AS customer_name, u.email AS customer_email
    FROM grievances g
    JOIN users u ON u.id = g.user_id
    LEFT JOIN orders o ON o.id = g.order_id`;

const map = (r) => ({
  id: r.grievance_id,
  orderId: r.order_public_id || '',
  category: r.category,
  subject: r.subject,
  message: r.message,
  status: r.status,
  response: r.admin_response || '',
  respondedAt: toIso(r.responded_at),
  createdAt: toIso(r.created_at),
  updatedAt: toIso(r.updated_at),
  customerName: r.customer_name,
  customerEmail: r.customer_email,
});

// ----- customer
const create = asyncHandler(async (req, res) => {
  const { category, subject, message, orderId } = req.body;

  // A complaint may only point at the customer's own order.
  let orderRowId = null;
  if (orderId) {
    const [orders] = await pool.query('SELECT id FROM orders WHERE order_id = ? AND user_id = ?', [orderId, req.user.id]);
    if (!orders.length) throw badRequest('The selected order was not found in your account.');
    orderRowId = orders[0].id;
  }

  let publicId = null;
  for (let attempt = 0; attempt < 5 && !publicId; attempt += 1) {
    const candidate = newGrievanceId();
    try {
      await pool.query(
        'INSERT INTO grievances (grievance_id, user_id, order_id, category, subject, message) VALUES (?, ?, ?, ?, ?, ?)',
        [candidate, req.user.id, orderRowId, category, subject, message]
      );
      publicId = candidate;
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY' || attempt === 4) throw error;
    }
  }
  const [rows] = await pool.query(`${SELECT} WHERE g.grievance_id = ?`, [publicId]);
  res.status(201).json({ message: 'Your complaint has been submitted.', grievance: map(rows[0]) });
});

const listMine = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${SELECT} WHERE g.user_id = ? ORDER BY g.created_at DESC, g.id DESC LIMIT 200`, [req.user.id]);
  res.json({ grievances: rows.map(map) });
});

const getMine = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${SELECT} WHERE g.grievance_id = ? AND g.user_id = ?`, [req.params.grievanceId, req.user.id]);
  if (!rows.length) throw notFound('Complaint not found.');
  res.json({ grievance: map(rows[0]) });
});

// ----- admin
const listAll = asyncHandler(async (req, res) => {
  const { search = '', status = '' } = req.query;
  const where = [];
  const params = [];
  if (search) {
    const like = likePattern(search);
    where.push('(g.grievance_id LIKE ? OR g.subject LIKE ? OR g.message LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like, like, like);
  }
  if (status) {
    where.push('g.status = ?');
    params.push(status);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [rows] = await pool.query(`${SELECT} ${clause} ORDER BY g.created_at DESC, g.id DESC LIMIT 1000`, params);
  res.json({ grievances: rows.map(map) });
});

const respond = asyncHandler(async (req, res) => {
  const { status, response } = req.body;
  // A status-only update must never erase an earlier written response.
  const [result] = await pool.query(
    `UPDATE grievances
        SET status = ?,
            admin_response = COALESCE(?, admin_response),
            responded_by = IF(? IS NULL, responded_by, ?),
            responded_at = IF(? IS NULL, responded_at, UTC_TIMESTAMP()),
            updated_at = UTC_TIMESTAMP()
      WHERE grievance_id = ?`,
    [status, response, response, req.user.id, response, req.params.grievanceId]
  );
  if (!result.affectedRows) throw notFound('Complaint not found.');
  const [rows] = await pool.query(`${SELECT} WHERE g.grievance_id = ?`, [req.params.grievanceId]);
  res.json({ message: 'Complaint updated.', grievance: map(rows[0]) });
});

module.exports = { create, listMine, getMine, listAll, respond };
