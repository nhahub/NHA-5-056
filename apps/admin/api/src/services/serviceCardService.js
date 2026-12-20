// The service cards monitor (Step 14E): read only. The provider edits and publishes the card in the Client app;
// the Admin API creates it (approve) and unpublishes it (revoke) in serviceAccessService.js, nothing else.

const mongoose = require('mongoose');
const Service = require('../models/serviceModel');
const ProviderProfile = require('../models/providerProfileModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const paginate = require('../utils/paginate');

const { trusted } = mongoose;
const unique = (values) => [...new Set(values.filter(Boolean).map(String))];

// GET /service-cards?status=draft|published|unpublished|all&catalogId=&providerId=&page=&limit=   (newest first)
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const status = query.status ?? 'all';
  const filter = status === 'all' ? {} : { status };
  if (query.catalogId !== undefined) filter.catalogId = query.catalogId;
  if (query.providerId !== undefined) filter.providerId = query.providerId;

  const [cards, total] = await Promise.all([
    Service.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Service.countDocuments(filter),
  ]);
  const [providers, catalogs] = await Promise.all([
    ProviderProfile.find({ _id: trusted({ $in: unique(cards.map((c) => c.providerId)) }) }).select('fullName').lean(),
    ServiceCatalog.find({ _id: trusted({ $in: unique(cards.map((c) => c.catalogId)) }) }).select('code').lean(),
  ]);
  const providerOf = new Map(providers.map((p) => [String(p._id), p]));
  const catalogOf = new Map(catalogs.map((c) => [String(c._id), c]));

  return {
    cards: cards.map((card) => {
      const provider = providerOf.get(String(card.providerId));
      const catalog = catalogOf.get(String(card.catalogId));
      return {
        id: card._id,
        titleAr: card.titleAr,
        titleEn: card.titleEn,
        status: card.status,
        price: card.price ?? null,
        durationMinutes: card.durationMinutes ?? null,
        publishedAt: card.publishedAt || null,
        provider: provider ? { id: provider._id, fullName: provider.fullName } : null,
        catalog: catalog ? { id: catalog._id, code: catalog.code } : null,
      };
    }),
    total,
    page,
  };
};
