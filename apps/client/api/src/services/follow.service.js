const mongoose = require('mongoose');
const Follow = require('../models/ProviderFollow');
const Provider = require('../models/ProviderProfile');
const { activeUserIds } = require('./providerEligibility.service');
const { httpError, isObjectId, pageOf } = require('../utils/httpError');
const id = value => {
  if (!isObjectId(value)) throw httpError(400, 'Invalid provider ID.', 'VALIDATION_ERROR');
  return new mongoose.Types.ObjectId(String(value));
};
let indexReady;
// Explicitly ensure the unique constraint even when production disables autoIndex.
function ensureIndexes() {
  if (!indexReady) indexReady = Follow.createIndexes().catch(error => { indexReady = null; throw error; });
  return indexReady;
}
async function countsFor(ids) {
  if (!ids.length) return new Map();
  const rows = await Follow.aggregate([{ $match: { providerId: { $in: ids.map(id) } } }, { $group: { _id: '$providerId', count: { $sum: 1 } } }]);
  return new Map(rows.map(row => [String(row._id), row.count]));
}
async function states(patientId, ids) {
  if (!Array.isArray(ids) || ids.length > 50) throw httpError(400, 'At most 50 provider IDs are allowed.', 'VALIDATION_ERROR');
  const unique = [...new Set(ids.map(value => String(id(value))))];
  const keys = unique.map(id);
  const publicProviders = await Provider.find({ _id: { $in: keys }, isApproved: true }).select('userId').lean();
  const active = await activeUserIds(publicProviders.map(provider => provider.userId));
  const publicIds = publicProviders.filter(provider => active.has(String(provider.userId))).map(provider => String(provider._id));
  const publicSet = new Set(publicIds);
  const [counts, rows] = await Promise.all([countsFor(publicIds), Follow.find({ patientId, providerId: { $in: keys } }).select('providerId').lean()]);
  const followed = new Set(rows.map(row => String(row.providerId)));
  return unique.map(providerId => ({ providerId, isFollowing: followed.has(providerId), followerCount: publicSet.has(providerId) ? (counts.get(providerId) || 0) : null }));
}
async function follow(patientId, providerId) {
  const key = id(providerId);
  const provider = await Provider.findOne({ _id: key, isApproved: true, isAvailable: { $ne: false } }).select('userId').lean();
  if (!provider || !(await activeUserIds([provider.userId])).has(String(provider.userId))) throw httpError(404, 'Provider unavailable.', 'PROVIDER_UNAVAILABLE');
  await ensureIndexes();
  try { await Follow.updateOne({ patientId, providerId: key }, { $setOnInsert: { patientId, providerId: key, createdAt: new Date(), updatedAt: new Date() } }, { upsert: true, timestamps: false, setDefaultsOnInsert: true }); }
  catch (error) { if (error.code !== 11000) throw error; }
  return (await states(patientId, [key]))[0];
}
async function unfollow(patientId, providerId) {
  const key = id(providerId);
  await Follow.deleteOne({ patientId, providerId: key });
  return (await states(patientId, [key]))[0];
}
async function following(patientId, query) {
  const { page, limit, skip } = pageOf(query);
  // Page over the actual relationships (including now-hidden providers). Only expose public profile fields.
  const [rows, total] = await Promise.all([
    Follow.find({ patientId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).select('providerId').lean(),
    Follow.countDocuments({ patientId }),
  ]);
  const profiles = await Provider.find({ _id: { $in: rows.map(row => row.providerId) }, isApproved: true }).lean();
  const active = await activeUserIds(profiles.map(provider => provider.userId));
  const { cardsFor } = require('./catalog.service');
  const cards = await cardsFor(profiles.filter(provider => active.has(String(provider.userId))));
  const cardOf = new Map(cards.map(card => [String(card.id), card]));
  const providers = rows.map(row => cardOf.get(String(row.providerId)) || { id: String(row.providerId), hidden: true });
  return { providers, total, page, limit };
}
module.exports = { countsFor, states, follow, unfollow, following };
