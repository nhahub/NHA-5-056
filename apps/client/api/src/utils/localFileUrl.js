// Public URL of a document stored on this server's disk (legacy local storage, before R2).
//
// Multer saves every upload under  <STORAGE_PATH>/<userId>/<storedFileName>  (upload.middleware.js), and
// app.js serves that folder at /uploads. The URL therefore MUST include the <userId>/ folder: the old
// "/uploads/<storedFileName>" pointed at a file that doesn't exist and returned "Resource not found.".

const path = require("path");

const UPLOADS_DIR = path.resolve(process.env.STORAGE_PATH || path.join(__dirname, "../../storage/documents"));

const publicBase = () =>
  (process.env.CLIENT_PUBLIC_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, "");

/** "<userId>/<file>" relative to the uploads folder, or null when the document has no local file. */
const localRelativePath = (doc) => {
  // storageKey holds multer's absolute file.path for local uploads: the most reliable source.
  if (doc.storageKey && path.isAbsolute(doc.storageKey)) {
    const relative = path.relative(UPLOADS_DIR, doc.storageKey);
    if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) return relative;
  }
  if (!doc.storedFileName) return null;
  return doc.userId ? path.join(String(doc.userId), doc.storedFileName) : doc.storedFileName;
};

const localFileUrl = (doc) => {
  const relative = localRelativePath(doc);
  if (!relative) return null;
  const urlPath = relative.split(/[\\/]+/).map(encodeURIComponent).join("/");
  return `${publicBase()}/uploads/${urlPath}`;
};

module.exports = { UPLOADS_DIR, publicBase, localFileUrl };
