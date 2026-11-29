'use strict';
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/env');
const { pool } = require('../config/db');
const { unauthorized, forbidden } = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');

/** Create a signed JWT. The random `jti` lets us revoke it on logout. */
function signToken(user) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ role: user.role }, config.jwt.secret, {
    algorithm: 'HS256',
    expiresIn: config.jwt.expiresIn,
    subject: String(user.id),
    jwtid: jti,
  });
  return token;
}

function readBearer(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

/**
 * Session validation. A request is authenticated only if:
 *  1. the JWT signature + expiry are valid,
 *  2. the token was not revoked by a logout,
 *  3. the user still exists and is active.
 * The role is always read from the database, never trusted from the token.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const token = readBearer(req);
  if (!token) throw unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
  } catch {
    throw unauthorized('Your session has expired. Please log in again.');
  }

  const [revoked] = await pool.query('SELECT 1 FROM revoked_tokens WHERE jti = ? LIMIT 1', [payload.jti]);
  if (revoked.length) throw unauthorized('Your session has ended. Please log in again.');

  const [rows] = await pool.query(
    'SELECT id, name, email, phone, role, is_active, created_at FROM users WHERE id = ? LIMIT 1',
    [Number(payload.sub)]
  );
  const user = rows[0];
  if (!user || !user.is_active) throw unauthorized('This account is no longer active.');

  req.user = user;
  req.token = { jti: payload.jti, exp: payload.exp };
  next();
});

/** Role-based access control. Use after `authenticate`. */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(forbidden('You do not have permission to access this resource.'));
  }
  return next();
};

const requireAdmin = requireRole('admin');
const requireCustomer = requireRole('customer');

module.exports = { signToken, authenticate, requireRole, requireAdmin, requireCustomer };
