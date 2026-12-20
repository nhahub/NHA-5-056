// The parts of a request that services need: who is acting, from where, and on which login session.
// Controllers build it once (requestContext(req)) and pass it to services, so services never touch Express req / res.
// Scripts pass their own, e.g. { ip: 'local script', userAgent: 'npm run reset-owner-mfa' }.

module.exports = (req) => ({
  staff: req.staff, // the logged-in staff (set by protect), undefined on public routes
  session: req.authSession, // the login session of this device (set by protect)
  ip: req.ip,
  userAgent: (req.get('user-agent') || '').slice(0, 300),
});
