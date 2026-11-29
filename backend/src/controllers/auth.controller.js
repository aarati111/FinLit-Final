'use strict';
const bcrypt = require('bcrypt');
const config = require('../config/env');
const { pool } = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError, unauthorized, forbidden, conflict } = require('../utils/httpError');
const { toUser } = require('../utils/format');
const { signToken } = require('../middleware/auth');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

// Compared against when the email is unknown, so "no such user" and "wrong password" take equally long.
let dummyHashPromise;
const dummyHash = () => (dummyHashPromise ||= bcrypt.hash('finlit-dummy-password', config.bcryptRounds));

const hashPassword = (plain) => bcrypt.hash(plain, config.bcryptRounds);

const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body;
  const passwordHash = await hashPassword(password);

  let result;
  try {
    [result] = await pool.query(
      "INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')",
      [name, email, phone, passwordHash]
    );
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw conflict('An account with this email already exists. Please log in.');
    throw error;
  }

  const [rows] = await pool.query('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?', [result.insertId]);
  const user = rows[0];
  res.status(201).json({ message: 'Account created successfully.', token: signToken(user), user: toUser(user) });
});

/** Shared login routine. `expectedRole` keeps customer and admin sign-in separate. */
const makeLogin = (expectedRole) =>
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
    const user = rows[0];

    if (!user) {
      await bcrypt.compare(password, await dummyHash());
      throw unauthorized(GENERIC_LOGIN_ERROR);
    }

    // Temporary lock after repeated wrong passwords.
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const minutes = Math.max(1, Math.ceil((new Date(user.locked_until) - new Date()) / 60000));
      throw new HttpError(429, `Too many failed attempts. Try again in ${minutes} minute(s).`);
    }

    const passwordOk = await bcrypt.compare(password, user.password_hash);
    if (!passwordOk) {
      const attempts = Number(user.failed_login_attempts) + 1;
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        await pool.query(
          'UPDATE users SET failed_login_attempts = 0, locked_until = DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE) WHERE id = ?',
          [LOCK_MINUTES, user.id]
        );
      } else {
        await pool.query('UPDATE users SET failed_login_attempts = ? WHERE id = ?', [attempts, user.id]);
      }
      throw unauthorized(GENERIC_LOGIN_ERROR);
    }

    if (!user.is_active) throw forbidden('This account has been deactivated. Please contact support.');

    // Correct password but wrong door: tell them where to sign in.
    if (user.role !== expectedRole) {
      throw forbidden(
        expectedRole === 'customer'
          ? 'Administrator accounts must sign in from the admin login page.'
          : 'Admin access required.'
      );
    }

    await pool.query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = UTC_TIMESTAMP() WHERE id = ?', [user.id]);
    res.json({ message: 'Login successful.', token: signToken(user), user: toUser(user) });
  });

const login = makeLogin('customer');
const adminLogin = makeLogin('admin');

/** Session validation: returns the current user if the token is still valid. */
const me = (req, res) => res.json({ user: toUser(req.user) });

/** Real logout: the token's id is stored as revoked, so it stops working immediately. */
const logout = asyncHandler(async (req, res) => {
  await pool.query('INSERT IGNORE INTO revoked_tokens (jti, user_id, expires_at) VALUES (?, ?, ?)', [
    req.token.jti,
    req.user.id,
    new Date(req.token.exp * 1000),
  ]);
  res.json({ message: 'Logged out.' });
});

/** Housekeeping: revoked tokens that have expired anyway no longer need to be remembered. */
async function purgeExpiredTokens() {
  await pool.query('DELETE FROM revoked_tokens WHERE expires_at < UTC_TIMESTAMP()');
}

module.exports = { register, login, adminLogin, me, logout, hashPassword, purgeExpiredTokens };
