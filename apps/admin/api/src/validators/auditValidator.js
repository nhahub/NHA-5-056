// Request checks for /audit-logs: the actor filter must be a real id (Step 17 security review: every id from a
// query goes through isId). The action filter stays a plain string; an unknown action simply finds nothing.

const AppError = require('../utils/appError');
const { isId } = require('../utils/objectId');
const { validate } = require('./common');

// GET /audit-logs?action=&actor=&page=&limit=
exports.list = validate((req) => {
  if (req.query.actor !== undefined && !isId(req.query.actor)) throw new AppError('actor must be a valid id', 400);
});
