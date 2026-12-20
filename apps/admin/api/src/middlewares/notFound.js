// Answers 404 for any URL that no route handled. It is mounted after all the routes in app.js.

const AppError = require('../utils/appError');

module.exports = (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
};
