'use strict';
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const int = (value, fallback) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const NODE_ENV = process.env.NODE_ENV || 'development';

const config = {
  nodeEnv: NODE_ENV,
  isProduction: NODE_ENV === 'production',
  isTest: NODE_ENV === 'test',
  port: int(process.env.PORT, 5000),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  trustProxy: process.env.TRUST_PROXY === 'true',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: int(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'finlit_db',
  },

  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  bcryptRounds: int(process.env.BCRYPT_ROUNDS, 12),

  admin: {
    name: process.env.ADMIN_NAME || 'Administrator',
    email: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    password: process.env.ADMIN_PASSWORD || '',
  },

  store: {
    deliveryCharge: int(process.env.DELIVERY_CHARGE, 100),
    freeDeliveryThreshold: int(process.env.FREE_DELIVERY_THRESHOLD, 1000),
    maxQtyPerBook: int(process.env.MAX_QTY_PER_BOOK, 10),
    lowStockThreshold: int(process.env.LOW_STOCK_THRESHOLD, 5),
    utcOffsetMinutes: int(process.env.STORE_UTC_OFFSET_MINUTES, 0),
  },

  payment: {
    merchantName: process.env.MERCHANT_NAME || 'FinLit Bookstore',
    merchantQrImage: process.env.MERCHANT_QR_IMAGE || '',
  },
};

// Fail fast on an unsafe configuration instead of running insecurely.
const PLACEHOLDERS = ['', 'change_me', 'changeme', 'your_secret_here', 'secret'];
if (config.jwt.secret.length < 32 || PLACEHOLDERS.includes(config.jwt.secret.toLowerCase())) {
  throw new Error(
    'JWT_SECRET is missing or too short (min 32 characters). Set it in backend/.env. ' +
      "Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""
  );
}
if (!/^[+-]?\d{1,4}$/.test(String(config.store.utcOffsetMinutes))) {
  throw new Error('STORE_UTC_OFFSET_MINUTES must be an integer number of minutes.');
}

module.exports = config;
