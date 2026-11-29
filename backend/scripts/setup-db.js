'use strict';
// One-step database setup: schema -> sample books -> admin account.
//   npm run db:setup           create everything that is missing (safe to repeat)
//   npm run db:reset           DROP the database first, then create everything (deletes all data!)
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../src/config/env');
const { seedAdmin } = require('./seed-admin');
const { pool } = require('../src/config/db');

const SQL_DIR = path.join(__dirname, '..', 'database');

async function run() {
  const reset = process.argv.includes('--reset');
  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
  });

  try {
    if (reset) {
      if (config.isProduction) throw new Error('Refusing to reset the database while NODE_ENV=production.');
      console.log(`Dropping database ${config.db.database} ...`);
      await connection.query(`DROP DATABASE IF EXISTS \`${config.db.database}\``);
    }
    // schema.sql / sample-data.sql use `finlit_db`; swap in DB_NAME if it was changed.
    const load = (file) =>
      fs.readFileSync(path.join(SQL_DIR, file), 'utf8').replace(/finlit_db/g, config.db.database);

    console.log('Creating tables ...');
    await connection.query(load('schema.sql'));
    console.log('Loading sample books ...');
    await connection.query(load('sample-data.sql'));
  } finally {
    await connection.end();
  }

  try {
    const admin = await seedAdmin();
    console.log(`${admin.message} (${admin.email})`);
  } catch (e) {
    console.warn(`Admin not created: ${e.message}`);
  }
  console.log('\nDatabase ready.');
}

run()
  .catch((e) => {
    console.error(`\nSetup failed: ${e.code || ''} ${e.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
