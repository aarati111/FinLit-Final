'use strict';
const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Disabled while running automated tests so they are not throttled.
  skip: () => config.isTest,
};

/** Every API request. */
const apiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: { message: 'Too many requests. Please slow down and try again shortly.' },
});

/** Login / register: slows down password guessing and mass sign-ups. */
const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: { message: 'Too many attempts. Please wait 15 minutes and try again.' },
});

/** Money-sensitive writes (placing orders, submitting payments, complaints). */
const writeLimiter = rateLimit({
  ...base,
  windowMs: 10 * 60 * 1000,
  limit: 60,
  message: { message: 'Too many requests. Please wait a few minutes and try again.' },
});

module.exports = { apiLimiter, authLimiter, writeLimiter };
