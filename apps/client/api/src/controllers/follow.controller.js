const service = require('../services/follow.service');
const { handle, httpError } = require('../utils/httpError');
const privateResponse = res => res.set('Cache-Control', 'private, no-store');
const states = handle(async (req, res) => {
  privateResponse(res);
  if (typeof req.query.ids !== 'string') throw httpError(400, 'Provider IDs required.', 'VALIDATION_ERROR');
  res.json({ success: true, data: { states: await service.states(req.userId, req.query.ids.split(',')) } });
});
const follow = handle(async (req, res) => { privateResponse(res); res.json({ success: true, data: await service.follow(req.userId, req.params.providerId) }); });
const unfollow = handle(async (req, res) => { privateResponse(res); res.json({ success: true, data: await service.unfollow(req.userId, req.params.providerId) }); });
const following = handle(async (req, res) => {
  privateResponse(res);
  const { providers, total, page, limit } = await service.following(req.userId, req.query);
  res.json({ success: true, data: { providers }, total, page, limit });
});
module.exports = { states, follow, unfollow, following };
