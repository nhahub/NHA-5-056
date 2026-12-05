// Provider profile photo, stored in Cloudflare R2; MongoDB keeps the object key (photoKey) and the public link (photoUrl).
//
//   POST /api/profiles/me/photo        (provider)  multipart "photo" → R2 → photoKey + photoUrl
//   GET  /api/profiles/photo/:profileId (public)    → 302 to a short-lived presigned R2 URL
//
// photoUrl is an absolute link to the GET route above, so the web app, the public page and the Admin
// dashboard can all use it as a normal <img src>. The bucket itself stays private.

const crypto = require("crypto");
const mongoose = require("mongoose");
const ProviderProfile = require("../models/ProviderProfile");
const r2 = require("../services/r2.service");
const { getProfileByUserId } = require("../services/profile.service");
const { publicBase } = require("../utils/localFileUrl");

const { normalizeAvatar } = require("../utils/avatarImage");

const PHOTO_URL_SECONDS = 600;

const uploadMyPhoto = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No photo uploaded. Send it in the "photo" field.' });
    }

    const image = await normalizeAvatar(req.file);
    const profile = await ProviderProfile.findOne({ userId: req.user._id }).select("+photoKey");
    if (!profile) {
      return res.status(404).json({ success: false, message: "Provider profile not found. Please complete your profile first." });
    }
    const prefix = `avatars/providers/${profile._id}/`;
    const key = `${prefix}${Date.now()}-${crypto.randomBytes(8).toString("hex")}.webp`;
    await r2.putObject({ key, body: image, contentType: "image/webp", contentLength: image.length });
    // CAS prevents concurrent uploads from deleting a winning object or silently overwriting a newer photo.
    // On ambiguous DB/network failure retain the object: a committed write may already reference it.
    const previousKey = profile.photoKey || null;
    const result = await ProviderProfile.updateOne(
      { _id: profile._id, userId: req.user._id, photoKey: previousKey },
      { $set: { photoKey: key, photoUrl: `${publicBase()}/api/profiles/photo/${profile._id}?v=${Date.now()}-${crypto.randomBytes(4).toString("hex")}` } },
      { runValidators: true }
    );
    if (!result.matchedCount) {
      await r2.deleteObject(key).catch(() => {});
      return res.status(409).json({ success: false, message: "Profile photo changed. Refresh and try again." });
    }
    // Only delete objects in the dedicated avatar namespace; older document keys may be shared.
    if (previousKey && previousKey.startsWith(prefix) && previousKey !== key) {
      await r2.deleteObject(previousKey).catch(() => console.warn("Old avatar cleanup failed."));
    }

    // Same shape as GET /api/profiles/me
    const data = await getProfileByUserId(req.user);
    return res.status(200).json({ success: true, message: "Profile photo updated successfully.", data });
  } catch (error) {
    console.error("Upload Photo Error:", error.name);
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode && error.statusCode < 500 ? error.message : "Photo service is unavailable. Please try again." });
  }
};

const servePhoto = async (req, res) => {
  try {
    const { profileId } = req.params;
    if (!mongoose.isValidObjectId(profileId)) {
      return res.status(404).json({ success: false, message: "Photo not found." });
    }
    const profile = await ProviderProfile.findById(profileId).select("+photoKey");
    if (!profile?.photoKey) {
      return res.status(404).json({ success: false, message: "Photo not found." });
    }
    const url = await r2.createDownloadUrl({ key: profile.photoKey, expiresIn: PHOTO_URL_SECONDS });
    // Cached for less time than the presigned URL lives, so a cached redirect is always still valid.
    res.set("Cache-Control", "public, max-age=300");
    return res.redirect(302, url);
  } catch (error) {
    console.error("Serve Photo Error:", error.name);
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode && error.statusCode < 500 ? error.message : "Photo service is unavailable. Please try again." });
  }
};

module.exports = { uploadMyPhoto, servePhoto };
