// An error we expect (bad input, not allowed, not found ...): the error handler sends its message to the API user.
// Optional third argument { code, details }: a stable code for the frontend (e.g. NOT_READY_TO_APPROVE) and a list
// of short reasons. Calls with two arguments behave exactly as before.

class AppError extends Error {
  constructor(message, statusCode, { code, details } = {}) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;
    if (typeof code === 'string') this.code = code;
    if (Array.isArray(details)) this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
