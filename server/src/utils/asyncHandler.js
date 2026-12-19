// Express 4 does not catch rejected promises from async handlers.
// Wrapping them forwards the error to our central error handler.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
