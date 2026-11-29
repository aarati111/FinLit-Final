'use strict';
const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  // Dates are stored in UTC and exchanged as JS Dates in UTC.
  timezone: 'Z',
  // DECIMAL columns come back as JS numbers instead of strings.
  decimalNumbers: true,
});

// Every connection speaks UTC, so UTC_TIMESTAMP()/stored values always agree.
pool.pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

/**
 * Run `work(connection)` inside a transaction.
 * Commits on success, rolls back (and rethrows) on any error.
 */
async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      /* connection already broken; nothing more to do */
    }
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { pool, withTransaction };
