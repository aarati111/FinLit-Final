'use strict';
const crypto = require('crypto');
const config = require('../config/env');

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Local calendar date of the store as YYYYMMDD (used inside public ids).
function storeDateStamp(date = new Date()) {
  const shifted = new Date(date.getTime() + config.store.utcOffsetMinutes * 60000);
  return shifted.toISOString().slice(0, 10).replace(/-/g, '');
}

// Unambiguous random characters (no 0/O/1/I) for human-readable ids.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomCode(length) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

const newOrderId = () => `FL-${storeDateStamp()}-${randomCode(5)}`;
const newPaymentReference = () => `PAY-${storeDateStamp()}-${randomCode(8)}`;
const newGrievanceId = () => `GRV-${storeDateStamp()}-${randomCode(5)}`;
const receiptNumberFor = (orderPublicId) => `RCT-${orderPublicId.replace(/^FL-/, '')}`;

const toIso = (d) => (d ? new Date(d).toISOString() : null);

// ---- row -> API shape (keeps the field names the React pages already use)
const toUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  phone: row.phone || '',
  role: row.role,
  registeredDate: toIso(row.created_at),
});

const toBook = (row) => ({
  id: row.id,
  name: row.name,
  author: row.author,
  genre: row.genre,
  price: Number(row.price),
  stock: Number(row.stock),
  pages: row.pages ?? '',
  language: row.language || 'English',
  publicationYear: row.publication_year ?? '',
  description: row.description || '',
  image: row.image || '',
});

module.exports = {
  round2,
  storeDateStamp,
  newOrderId,
  newPaymentReference,
  newGrievanceId,
  receiptNumberFor,
  toIso,
  toUser,
  toBook,
};
