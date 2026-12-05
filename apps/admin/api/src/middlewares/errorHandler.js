// The global error handler: every error from any route ends here (it is the last app.use in app.js).
// Known errors (bad id, duplicate, validation, bad JSON, bad or expired token) become clear 4xx answers.
// In production unknown errors only say "Something went wrong!", so no internal details leak.

const AppError = require('../utils/appError');

const handleCastErrorDB = (err) =>
  new AppError(`Invalid ${err.path}: ${err.value}.`, 400);

const handleDuplicateFieldsDB = (err) => {
  // keyValue can be missing on some MongoDB-compatible servers, so never assume it exists
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  return new AppError(`Duplicate value for "${field}". Please use another value.`, 400);
};

const handleValidationErrorDB = (err) => {
  const messages = Object.values(err.errors).map((el) => el.message);
  return new AppError(`Invalid input data. ${messages.join('. ')}`, 400);
};

const handleJWTError = () =>
  new AppError('Invalid token. Please log in again.', 401);

// Access tokens live only a few minutes: the frontend should call POST /auth/refresh and try again
const handleJWTExpiredError = () =>
  new AppError('Your access token has expired. Refresh it to get a new one.', 401);

const handleInvalidJSON = () => new AppError('Invalid JSON', 400);

const handleBodyTooLarge = () => new AppError('Request body too large', 413);

// The optional code and details of an AppError (a string code only: a MongoDB numeric code is never sent)
const extras = (err) => ({
  ...(typeof err.code === 'string' ? { code: err.code } : {}),
  ...(Array.isArray(err.details) ? { details: err.details } : {}),
});

// Development: the clean status and message, plus the ORIGINAL error and stack for debugging
const sendErrorDev = (err, res, originalErr) => {
  res.status(err.statusCode).json({
    status: err.status,
    message: err.message,
    ...extras(err),
    error: originalErr,
    stack: originalErr.stack,
  });
};

const sendErrorProd = (err, res) => {
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
      ...extras(err),
    });
  }
  console.error('ERROR', err);
  res.status(500).json({ status: 'error', message: 'Something went wrong!' });
};

module.exports = (err, req, res, next) => {
  // Known errors become clear operational errors (400 / 401 / 413) in EVERY environment
  let error = err;
  if (err.type === 'entity.parse.failed') error = handleInvalidJSON();
  if (err.type === 'entity.too.large') error = handleBodyTooLarge();
  if (err.name === 'CastError') error = handleCastErrorDB(err);
  if (err.code === 11000) error = handleDuplicateFieldsDB(err);
  if (err.name === 'ValidationError') error = handleValidationErrorDB(err);
  if (err.name === 'JsonWebTokenError') error = handleJWTError();
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();

  error.statusCode = error.statusCode || 500;
  error.status = error.status || 'error';

  if (process.env.NODE_ENV === 'development') return sendErrorDev(error, res, err);
  sendErrorProd(error, res);
};