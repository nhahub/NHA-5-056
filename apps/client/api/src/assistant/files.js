'use strict';
// Photos and voice notes in the assistant chat: checked and cleaned on upload, kept privately for a few days,
// and given to the model as file parts. The saved model history only keeps references ("assistant-file:<id>"):
// the bytes are put back for the last turns with files, older ones become a short note.
const multer = require('multer');
const mongoose = require('mongoose');
const AssistantFile = require('./models/AssistantFile');
const { settings } = require('./config');
const { httpError } = require('../utils/httpError');

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // what the browser may send (photos are made smaller before upload)
const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // 75 s of 16 kHz mono 16-bit WAV is 2.4 MB
const MAX_AUDIO_MS = 75 * 1000;
const MIN_AUDIO_MS = 400;
const IMAGE_EDGE = 1600; // px: enough to see a wound or read a prescription, small for the model
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const REF = 'assistant-file:';

// lean() gives BSON Binary for Buffer fields: the model and the response need plain bytes
const bytes = (value) => (Buffer.isBuffer(value) ? value : value?.buffer ? Buffer.from(value.buffer) : Buffer.from(value || []));
const MEDIA_TURNS = 2; // the model sees the files of the last two turns that had files again; older ones become a note

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 4, parts: 5 },
});

/** multipart "file" → req.file, with the assistant's own error codes. */
function receive(req, res, next) {
  upload.single('file')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') return next(httpError(413, 'The file is too large.', 'FILE_TOO_LARGE'));
    if (error) return next(httpError(400, 'The file could not be read.', 'FILE_INVALID'));
    if (!req.file?.buffer?.length) return next(httpError(400, 'Choose a photo or record a voice note.', 'FILE_MISSING'));
    return next();
  });
}

// ---------- checks ----------

function sniffImage(buffer) {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/** A plain PCM WAV (what the widget records): its format and length, or null. */
function readWav(buffer) {
  if (buffer.length < 44 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') return null;
  let offset = 12;
  let format = null;
  let dataBytes = 0;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ' && size >= 16 && body + 16 <= buffer.length) {
      format = {
        audioFormat: buffer.readUInt16LE(body),
        channels: buffer.readUInt16LE(body + 2),
        sampleRate: buffer.readUInt32LE(body + 4),
        bits: buffer.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      dataBytes = Math.min(size, buffer.length - body);
      break;
    }
    offset = body + size + (size % 2);
  }
  if (!format || format.audioFormat !== 1 || format.bits !== 16 || format.channels < 1 || format.channels > 2) return null;
  if (format.sampleRate < 8000 || format.sampleRate > 48000 || !dataBytes) return null;
  return { ...format, durationMs: Math.round((dataBytes / (format.sampleRate * format.channels * 2)) * 1000) };
}

/** Re-encode a photo: upright, at most IMAGE_EDGE px, JPEG, and no metadata (location, camera...) left in it. */
async function cleanImage(buffer) {
  const sharp = require('sharp');
  try {
    const { data, info } = await sharp(buffer, { failOn: 'error', limitInputPixels: 50e6 })
      .rotate()
      .resize({ width: IMAGE_EDGE, height: IMAGE_EDGE, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: 'white' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw httpError(400, 'This photo could not be opened. Send a JPG or PNG photo.', 'FILE_INVALID');
  }
}

// ---------- storage ----------

const expiry = () => new Date(Date.now() + settings().fileDays * 24 * 60 * 60 * 1000);

const describe = (file) => ({
  id: String(file._id),
  kind: file.kind,
  mediaType: file.mediaType,
  size: file.size,
  ...(file.kind === 'image' ? { width: file.width, height: file.height } : { durationMs: file.durationMs }),
});

/** Check, clean and keep one uploaded file. The kind follows the bytes, not the name or the declared type. */
async function save(userId, file, kinds) {
  const buffer = file.buffer;
  const imageType = sniffImage(buffer);
  if (imageType && IMAGE_TYPES.includes(imageType)) {
    if (!kinds.includes('image')) throw httpError(415, 'Photos are not available right now.', 'FILE_TYPE');
    const image = await cleanImage(buffer);
    const doc = await AssistantFile.create({
      userId,
      kind: 'image',
      mediaType: 'image/jpeg',
      data: image.data,
      size: image.data.length,
      width: image.width,
      height: image.height,
      expiresAt: expiry(),
    });
    return describe(doc);
  }
  const wav = readWav(buffer);
  if (wav) {
    if (!kinds.includes('audio')) throw httpError(415, 'Voice notes are not available right now.', 'FILE_TYPE');
    if (buffer.length > MAX_AUDIO_BYTES || wav.durationMs > MAX_AUDIO_MS) throw httpError(413, 'Voice notes are limited to one minute.', 'VOICE_TOO_LONG');
    if (wav.durationMs < MIN_AUDIO_MS) throw httpError(400, 'The voice note is empty. Hold the mic a little longer.', 'VOICE_TOO_SHORT');
    const doc = await AssistantFile.create({
      userId,
      kind: 'audio',
      mediaType: 'audio/wav',
      data: buffer,
      size: buffer.length,
      durationMs: wav.durationMs,
      expiresAt: expiry(),
    });
    return describe(doc);
  }
  throw httpError(415, 'Send a photo (JPG, PNG or WebP) or a voice note.', 'FILE_TYPE');
}

/** The user's own files for a message, in the order given. Unknown, expired or someone else's: 400. */
async function forMessage(userId, ids) {
  if (!ids.length) return [];
  const found = await AssistantFile.find({ _id: { $in: ids }, userId }).lean();
  const byId = new Map(found.map((f) => [String(f._id), f]));
  const files = ids.map((id) => byId.get(id));
  if (files.some((f) => !f)) throw httpError(400, 'A file is no longer available. Attach it again.', 'FILE_EXPIRED');
  return files.map((f) => ({ ...f, data: bytes(f.data) }));
}

async function open(userId, id) {
  if (!mongoose.isValidObjectId(id)) return null;
  const file = await AssistantFile.findOne({ _id: id, userId }).lean();
  return file ? { ...file, data: bytes(file.data) } : null;
}

const removeAll = (userId) => AssistantFile.deleteMany({ userId });

// ---------- model messages ----------

/** The user's turn for the model: their words, then the files (Gemini reads photos and listens to voice notes). */
function userMessage(text, files, { withData }) {
  if (!files.length) return { role: 'user', content: text };
  const parts = [];
  if (text) parts.push({ type: 'text', text });
  for (const file of files) {
    parts.push({ type: 'file', mediaType: file.mediaType, data: withData ? file.data : `${REF}${file._id}` });
  }
  if (!text) parts.push({ type: 'text', text: files.every((f) => f.kind === 'audio') ? '(voice note)' : '(photo)' });
  return { role: 'user', content: parts };
}

const fileRefs = (message) =>
  message?.role === 'user' && Array.isArray(message.content)
    ? message.content.filter((p) => p?.type === 'file' && typeof p.data === 'string' && p.data.startsWith(REF))
    : [];

const note = (part) => ({ type: 'text', text: part.mediaType?.startsWith('audio') ? '[voice note sent earlier]' : '[photo sent earlier]' });

/**
 * Saved history → what the model gets: the files of the last MEDIA_TURNS turns that had files come back as bytes,
 * older (or deleted) ones become a short note, so old photos never fill the context.
 */
async function hydrate(userId, history) {
  const withFiles = history.map((m, i) => (fileRefs(m).length ? i : -1)).filter((i) => i >= 0);
  const recent = new Set(withFiles.slice(-MEDIA_TURNS));
  const ids = [...recent].flatMap((i) => fileRefs(history[i]).map((p) => p.data.slice(REF.length))).filter((id) => mongoose.isValidObjectId(id));
  const found = ids.length ? await AssistantFile.find({ _id: { $in: ids }, userId }).select('data mediaType').lean() : [];
  const byId = new Map(found.map((f) => [String(f._id), f]));
  return history.map((message, i) => {
    if (!fileRefs(message).length) return message;
    return {
      ...message,
      content: message.content.map((part) => {
        if (part?.type !== 'file' || typeof part.data !== 'string' || !part.data.startsWith(REF)) return part;
        const file = recent.has(i) ? byId.get(part.data.slice(REF.length)) : null;
        return file ? { type: 'file', mediaType: file.mediaType, data: bytes(file.data) } : note(part);
      }),
    };
  });
}

/** What is kept of a user turn's files in the transcript the widget shows. */
const attachmentsOf = (files) => files.map((file) => describe(file));

module.exports = { receive, save, forMessage, open, removeAll, userMessage, hydrate, attachmentsOf, readWav, REF };
