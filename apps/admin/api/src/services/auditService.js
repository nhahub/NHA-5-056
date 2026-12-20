// The audit log: writing one line for every important action, and reading the log (GET /audit-logs, owner only).
//   await auditService.record(ctx, 'staff.created', { target: staff._id, meta: { email, role } });
//   await auditService.record(ctx, 'application.approved', { target: app._id, targetModel: 'ProviderApplication' });
// ctx comes from utils/requestContext.js. The actor defaults to ctx.staff; pass it yourself when nobody is logged
// in yet (login). The target is a staff member unless you pass targetModel. Writing never breaks the request.

const AuditLog = require('../models/auditLogModel');
const paginate = require('../utils/paginate');

exports.record = async (ctx, action, { actor = ctx.staff?._id, target, targetModel = 'Staff', meta } = {}) => {
  try {
    await AuditLog.create({
      action,
      actor,
      target,
      targetModel: target ? targetModel : undefined,
      meta,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
    });
  } catch (err) {
    console.error('AUDIT LOG FAILED:', action, err.message);
  }
};

// A short summary of the target, whatever it is: staff -> name, email, role. Application, document or
// verification -> status (+ documentType, fileName). Profession or catalog service -> code.
// Fields a model does not have are skipped.
const TARGET_SUMMARY = 'name email role status documentType fileName code';

// The admin web contract uses `id`, while lean populated documents expose Mongo's `_id`.
// Shape every reference explicitly so no target model's serialization settings can break the table.
const idOf = (value) => String(value?._id || '');

const shapeActor = (actor) => actor ? {
  id: idOf(actor),
  name: actor.name,
  email: actor.email,
  role: actor.role,
} : null;

const shapeTarget = (target) => {
  if (!target) return null;
  const summary = { id: idOf(target) };
  TARGET_SUMMARY.split(' ').forEach((field) => {
    if (target[field] !== undefined) summary[field] = target[field];
  });
  return summary;
};

const shapeLog = (log) => ({
  id: idOf(log),
  action: log.action,
  actor: shapeActor(log.actor),
  target: shapeTarget(log.target),
  targetModel: log.targetModel || (log.target ? 'Staff' : null),
  meta: log.meta || null,
  ip: log.ip || '',
  userAgent: log.userAgent || '',
  createdAt: log.createdAt,
});

// GET /audit-logs?action=login.failed&actor=<staffId>&page=1&limit=20   (newest first)
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);

  // only plain strings are accepted, so operators like ?action[$ne]=x are ignored
  const filter = {};
  if (typeof query.action === 'string') filter.action = query.action;
  if (typeof query.actor === 'string') filter.actor = query.actor;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      // includeInactive: still show the name of staff who were deactivated later
      .populate({ path: 'actor', select: 'name email role', options: { includeInactive: true } })
      .populate({ path: 'target', select: TARGET_SUMMARY, options: { includeInactive: true } })
      .lean(),
    AuditLog.countDocuments(filter),
  ]);
  return { logs: logs.map(shapeLog), total, page };
};
