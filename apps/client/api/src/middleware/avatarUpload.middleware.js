// Provider profile photo upload: kept in memory (max 5 MB), checked by real file signature in the controller,
// then stored in Cloudflare R2. Nothing is written to this server's disk.

const multer = require("multer");

const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const ALLOWED_PHOTO_MIME = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_SIZE, files: 1, fields: 4, fieldSize: 4096, fieldNameSize: 100, parts: 6 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_PHOTO_MIME.includes(file.mimetype)) {
      const error = new Error("Photo must be a JPEG, PNG or WebP image.");
      error.statusCode = 400;
      return cb(error, false);
    }
    return cb(null, true);
  }
});

const handleAvatarUpload = (req, res, next) => {
  upload.single("photo")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ success: false, message: "Photo exceeds the maximum size of 5MB." });
    }
    return res.status(err.statusCode || 400).json({ success: false, message: err.message });
  });
};

module.exports = { MAX_PHOTO_SIZE, handleAvatarUpload: require("./uploadProtection").protectUpload(handleAvatarUpload) };
