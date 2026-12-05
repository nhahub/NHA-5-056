// Wraps an async route handler so any error it throws goes to the global error handler.
// Use it instead of writing try/catch in every controller.

module.exports = (fn) => (req, res, next) => {
  fn(req, res, next).catch(next);
};
