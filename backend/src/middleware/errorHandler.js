'use strict';
const config = require('../config/env');
const { HttpError } = require('../utils/httpError');

const notFoundHandler = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl.split('?')[0]}` });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof HttpError) {
    const body = { message: err.message };
    if (err.errors) body.errors = err.errors;
    if (err.issues) body.issues = err.issues;
    return res.status(err.status).json(body);
  }

  // Malformed JSON / body too large (thrown by express.json)
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Malformed JSON in request body.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.' });

  // Duplicate key that a controller did not translate itself.
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That record already exists.' });

  // Anything else is a bug or an outage: log the detail, hide it from the client.
  if (!config.isTest) console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  return res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
};

module.exports = { notFoundHandler, errorHandler };
