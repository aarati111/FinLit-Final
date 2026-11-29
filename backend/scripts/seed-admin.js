'use strict';
// Creates the administrator account from ADMIN_* values in backend/.env.
// The password is hashed with bcrypt; nothing is stored in plain text.
//   npm run db:admin                      -> create if missing
//   npm run db:admin -- --reset-password  -> also set the password from .env on an existing admin
const config = require('../src/config/env');
const { pool } = require('../src/config/db');
const { hashPassword } = require('../src/controllers/auth.controller');

async function seedAdmin({ resetPassword = false } = {}) {
  const { name, email, password } = config.admin;
  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first.');
  }
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error('ADMIN_PASSWORD must be at least 10 characters and contain letters and numbers.');
  }

  const [rows] = await pool.query('SELECT id, role FROM users WHERE email = ?', [email]);
  if (rows.length) {
    if (rows[0].role !== 'admin') throw new Error(`${email} already exists as a customer. Use a different ADMIN_EMAIL.`);
    if (!resetPassword) return { created: false, email, message: 'Admin already exists (use --reset-password to change the password).' };
    await pool.query(
      'UPDATE users SET password_hash = ?, name = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
      [await hashPassword(password), name, rows[0].id]
    );
    return { created: false, email, message: 'Admin password updated.' };
  }
  await pool.query("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [
    name, email, await hashPassword(password),
  ]);
  return { created: true, email, message: 'Admin account created.' };
}

module.exports = { seedAdmin };

if (require.main === module) {
  seedAdmin({ resetPassword: process.argv.includes('--reset-password') })
    .then((r) => console.log(`${r.message} (${r.email})`))
    .catch((e) => { console.error(`Error: ${e.message}`); process.exitCode = 1; })
    .finally(() => pool.end());
}
