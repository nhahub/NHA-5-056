// Public v3 catalog over HTTP (no login): provider types, categories, services, a service's providers, provider
// search and the public provider profile. Rules: services/catalog.service.js.
const catalog = require("../services/catalog.service");
const { handle } = require("../utils/httpError");

const ok = (res, data, extra = {}) => res.status(200).json({ success: true, ...extra, data });

// Public lists can be cached a little by the browser / CDN (they change only when the admin edits the catalog)
const cache = (res, seconds = 60) => res.set("Cache-Control", `public, max-age=${seconds}, stale-while-revalidate=300`);

// Catalog lifecycle edits should not be hidden by a five-minute stale cache.
const catalogCache = (res) => res.set("Cache-Control", "public, max-age=15, must-revalidate");

const providerTypes = handle(async (req, res) => {
  catalogCache(res);
  ok(res, { providerTypes: await catalog.listProviderTypes() });
});

const providerType = handle(async (req, res) => {
  catalogCache(res);
  ok(res, { providerType: await catalog.getProviderType(req.params.id) });
});

const categories = handle(async (req, res) => {
  catalogCache(res);
  ok(res, { categories: await catalog.listCategories() });
});

const services = handle(async (req, res) => {
  catalogCache(res);
  const { items, total, page, limit } = await catalog.listServices(req.query);
  ok(res, { services: items }, { total, page, limit });
});

const service = handle(async (req, res) => {
  catalogCache(res);
  ok(res, { service: await catalog.getService(req.params.idOrCode) });
});

const serviceProviders = handle(async (req, res) => {
  const { items, total, page, limit } = await catalog.listServiceProviders(req.params.idOrCode, req.query);
  ok(res, { providers: items }, { total, page, limit });
});

const searchProviders = handle(async (req, res) => {
  const { items, total, page, limit } = await catalog.searchProviders(req.query);
  ok(res, { providers: items }, { total, page, limit });
});

const publicProvider = handle(async (req, res) => {
  res.set("Cache-Control", "no-store");
  ok(res, await catalog.getPublicProvider(req.params.id));
});

const providerReviews = handle(async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { reviews, ratingAvg, ratingCount, distribution, total, page, limit } = await catalog.getProviderReviews(req.params.id, req.query);
  ok(res, { reviews, ratingAvg, ratingCount, distribution }, { total, page, limit });
});

const publicProviders = handle(async (req, res) => {
  cache(res, 300);
  ok(res, { providers: await catalog.listPublicProviders() });
});

module.exports = { providerTypes, providerType, categories, services, service, serviceProviders, searchProviders, publicProvider, providerReviews, publicProviders };
