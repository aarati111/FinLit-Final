'use strict';
const { badRequest } = require('../utils/httpError');

/**
 * validate(schema, 'body' | 'query' | 'params')
 * Replaces req[source] with the parsed (trimmed / coerced / defaulted) data.
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const errors = result.error.issues.map((i) => ({
      field: i.path.join('.') || source,
      message: i.message,
    }));
    return next(badRequest(errors[0].message, { errors }));
  }
  // `req.query` is a getter in Express 5; assigning is fine in Express 4, but keep it safe.
  Object.defineProperty(req, source, { value: result.data, writable: true, configurable: true });
  return next();
};

module.exports = validate;
