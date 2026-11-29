'use strict';
const config = require('./config/env');
const { pool } = require('./config/db');
const app = require('./app');
const { purgeExpiredTokens } = require('./controllers/auth.controller');

async function start() {
  // Fail early with a readable message if MySQL is not reachable / not set up.
  try {
    await pool.query('SELECT 1 FROM users LIMIT 1');
  } catch (error) {
    console.error('\nCould not connect to the FinLit database.');
    console.error(`  Host: ${config.db.host}:${config.db.port}  Database: ${config.db.database}  User: ${config.db.user}`);
    console.error(`  Reason: ${error.code || error.message}`);
    console.error('  Check backend/.env and make sure you ran:  npm run db:setup\n');
    process.exit(1);
  }

  const server = app.listen(config.port, () => {
    console.log(`FinLit API running on http://localhost:${config.port}  (${config.nodeEnv})`);
  });

  purgeExpiredTokens().catch(() => {});
  const timer = setInterval(() => purgeExpiredTokens().catch(() => {}), 60 * 60 * 1000);
  timer.unref();

  const shutdown = (signal) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
