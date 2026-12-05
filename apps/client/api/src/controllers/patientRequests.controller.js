// Patient service requests over HTTP (v3): post a public or a direct request, follow it, compare the offers,
// accept one (the booking and the chat are created), decline a counter-proposal, cancel.
// Rules: services/marketplace.service.js.
const marketplace = require("../services/marketplace.service");
const { handle } = require("../utils/httpError");

const ok = (res, data, status = 200, extra = {}) => res.status(status).json({ success: true, ...extra, data });

const create = handle(async (req, res) => ok(res, { request: await marketplace.createPublicRequest(req.user, req.body || {}) }, 201));
const createDirect = handle(async (req, res) => ok(res, { request: await marketplace.createDirectRequest(req.user, req.body || {}) }, 201));
const list = handle(async (req, res) => {
  const { items, total, page, limit } = await marketplace.listMyRequests(req.user, req.query);
  ok(res, { requests: items }, 200, { total, page, limit });
});
const get = handle(async (req, res) => ok(res, { request: await marketplace.getMyRequest(req.user, req.params.id) }));
const cancel = handle(async (req, res) => ok(res, { request: await marketplace.cancelMyRequest(req.user, req.params.id, req.body || {}) }));
const accept = handle(async (req, res) => ok(res, await marketplace.acceptOffer(req.user, req.params.id, req.params.offerId), 201));
const decline = handle(async (req, res) => ok(res, { request: await marketplace.declineOffer(req.user, req.params.id, req.params.offerId) }));

module.exports = { create, createDirect, list, get, cancel, accept, decline };
