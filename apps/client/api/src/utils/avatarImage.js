const path = require("node:path");
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const formats = { jpeg: { mime: "image/jpeg", extensions: [".jpg", ".jpeg"] }, png: { mime: "image/png", extensions: [".png"] }, webp: { mime: "image/webp", extensions: [".webp"] } };
const invalid = (message) => Object.assign(new Error(message), { statusCode: 400 });

// Decode the actual image and normalize it. Strip EXIF (including location), limit pixels and output size.
async function normalizeAvatar(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || !file.buffer.length || file.buffer.length > MAX_PHOTO_SIZE) {
    throw invalid("Photo must be between 1 byte and 5 MB.");
  }
  const sharp = require("sharp");
  const image = sharp(file.buffer, { failOn: "warning", limitInputPixels: 20_000_000 });
  try {
    const info = await image.metadata();
    const format = formats[info.format];
    if (!format || format.mime !== file.mimetype || !format.extensions.includes(path.extname(file.originalname || "").toLowerCase()) || (info.pages || 1) !== 1) {
      throw invalid("Photo extension, MIME type and actual image format must match (JPEG, PNG or WebP; still images only).");
    }
    return await image.rotate().resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  } catch (error) {
    if (error.statusCode === 400) throw error;
    throw invalid("Photo could not be decoded. Choose a valid JPEG, PNG or WebP image.");
  }
}
module.exports = { normalizeAvatar, MAX_PHOTO_SIZE };
