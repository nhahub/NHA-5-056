// The rules that decide WHO may do WHAT in the v3 marketplace. Every list and every write uses these functions, so
// the frontend can never widen what the backend allows.
//   * a provider is generally verified when the admin approved their application (providerprofiles.isApproved)
//   * a provider may offer a service only with an APPROVED service application for it
//   * a provider receives a request only for a governorate they cover, when they are available at that time
const User = require("../models/User");
const ProviderProfile = require("../models/ProviderProfile");
const ServiceAccess = require("../models/ServiceAccess");
const { toGovernorateKey } = require("../utils/governorates");
const { cairoParts, toMinutes, WEEKDAYS } = require("../utils/cairoTime");
const { httpError } = require("../utils/httpError");

// serviceArea is [{ governorate, city }] (Client) or { governorates: [] } (Admin seed data): both are read
const coverageOf = (provider) => {
  const area = provider?.serviceArea;
  let names = [];
  if (Array.isArray(area)) names = area.map((entry) => entry?.governorate);
  else if (area && Array.isArray(area.governorates)) names = area.governorates;
  return [...new Set(names.map(toGovernorateKey).filter(Boolean))];
};

const coversGovernorate = (provider, governorate) => {
  const key = toGovernorateKey(governorate);
  return !!key && coverageOf(provider).includes(key);
};

// availability is [{ day: "saturday", startTime, endTime }] (Client) or { weeklySlots: [{ day: 0..6, from, to }] }
const slotsOf = (provider) => {
  const availability = provider?.availability;
  if (Array.isArray(availability)) {
    return availability.map((slot) => ({ day: slot.day, from: slot.startTime, to: slot.endTime }));
  }
  if (availability && Array.isArray(availability.weeklySlots)) {
    return availability.weeklySlots.map((slot) => ({ day: WEEKDAYS[slot.day], from: slot.from, to: slot.to }));
  }
  return [];
};

// Available = the "accepting requests" switch is on and, when weekly hours are set, the time falls inside one
const isAvailableAt = (provider, when) => {
  if (provider?.isAvailable === false) return false;
  const slots = slotsOf(provider).filter((slot) => slot.day && toMinutes(slot.from) !== null && toMinutes(slot.to) !== null);
  if (!slots.length || !when) return true;
  const moment = cairoParts(when);
  const minutes = moment.hour * 60 + moment.minute;
  return slots.some(
    (slot) => slot.day === moment.weekday && minutes >= toMinutes(slot.from) && minutes <= toMinutes(slot.to)
  );
};

// The provider behind a logged-in user (404 when the profile does not exist yet)
const providerOfUser = async (userId) => {
  const provider = await ProviderProfile.findOne({ userId }).lean();
  if (!provider) throw httpError(404, "Complete your provider profile first.", "PROFILE_MISSING");
  return provider;
};

// The provider must be generally verified (documents approved + interview passed + application approved)
const requireVerifiedProvider = async (user) => {
  const provider = await providerOfUser(user._id);
  if (user.isActive === false) throw httpError(403, "Your account is not active.", "ACCOUNT_INACTIVE");
  if (!provider.isApproved) {
    throw httpError(403, "Finish your general verification first (documents and interview).", "NOT_VERIFIED");
  }
  return provider;
};

const ELIGIBLE_ACCESS_FILTER = {
  status: "approved",
  $or: [
    { "assessment.result": "passed" },
    { assessment: { $exists: false } },
    { "assessment.type": "none", "assessment.overridden": true }
  ]
};

// The catalog ids this provider is APPROVED to offer (and passed practical assessment)
const approvedCatalogIds = async (providerId) => {
  const rows = await ServiceAccess.find({ providerId, ...ELIGIBLE_ACCESS_FILTER }).select("catalogId").lean();
  return rows.map((row) => row.catalogId);
};

const isApprovedFor = async (providerId, catalogId) =>
  !!(await ServiceAccess.exists({ providerId, catalogId, ...ELIGIBLE_ACCESS_FILTER }));

// The account behind a provider must still be active (deactivated accounts receive nothing)
const activeUserIds = async (userIds) => {
  const users = await User.find({ _id: { $in: userIds }, isActive: { $ne: false } }).select("_id").lean();
  return new Set(users.map((user) => String(user._id)));
};

module.exports = {
  ELIGIBLE_ACCESS_FILTER,
  coverageOf,
  coversGovernorate,
  slotsOf,
  isAvailableAt,
  providerOfUser,
  requireVerifiedProvider,
  approvedCatalogIds,
  isApprovedFor,
  activeUserIds
};
