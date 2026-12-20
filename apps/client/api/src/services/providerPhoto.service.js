const ProviderProfile = require("../models/ProviderProfile");
const r2 = require("./r2.service");
const { httpError } = require("../utils/httpError");

async function removeProviderPhoto(userId) {
  const profile = await ProviderProfile.findOne({ userId }).select("+photoKey");
  if (!profile) throw httpError(404, "Provider profile not found.", "NOT_FOUND");
  const key = profile.photoKey || null;
  const result = await ProviderProfile.updateOne({ _id: profile._id, userId, photoKey: key }, { $set: { photoUrl: null, photoKey: null } });
  if (!result.matchedCount) throw httpError(409, "Profile photo changed. Refresh and try again.", "PHOTO_CHANGED");
  if (key && key.startsWith(`avatars/providers/${profile._id}/`)) {
    await r2.deleteObject(key).catch(() => console.warn("Old avatar cleanup failed."));
  }
  return { success: true, message: "Profile photo removed." };
}
module.exports = { removeProviderPhoto };
