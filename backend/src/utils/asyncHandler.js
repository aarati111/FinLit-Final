'use strict';
// Lets controllers be `async` and forwards any rejected promise to the error handler.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
