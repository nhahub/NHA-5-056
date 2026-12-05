// protect: every protected route starts here. It reads the access token from the Authorization header and lets
// sessionService.authenticate check it (ADR-028: the token is only a pointer to the session, which must be active,
// belong to this staff, be inside the limits of the CURRENT role and be at the same generation).
// On success: req.staff (the staff from the database) and req.authSession (this device's session).

const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const sessionService = require('../services/sessionService');

exports.protect = catchAsync(async (req, res, next) => {
  const header = req.headers.authorization;
  const token = header && header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError('You are not logged in. Please log in to get access.', 401));

  const { staff, session } = await sessionService.authenticate(token);
  req.staff = staff;
  req.authSession = session;
  next();
});
