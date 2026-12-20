'use strict';
// Checks that run before the model is called: input limits, per-user rate limits, emergencies, page context.
const crypto = require('node:crypto');
const { httpError } = require('../utils/httpError');

// ---------- rate limits (fixed windows, shared across API replicas through the existing counters collection) ----------
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

async function hit(userId, windowMs, limit, label) {
  const Counter = require('../models/AuthRateCounter');
  const now = Date.now();
  const resetAt = (Math.floor(now / windowMs) + 1) * windowMs;
  const key = crypto.createHash('sha256').update(`assistant:${label}:${userId}:${resetAt}`).digest('hex');
  let row;
  try {
    row = await Counter.findOneAndUpdate(
      { _id: key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt) } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: false, maxTimeMS: 2500 }
    );
  } catch (error) {
    if (error.code !== 11000) throw httpError(503, 'Assistant temporarily unavailable.', 'ASSISTANT_UNAVAILABLE');
    row = await Counter.findOneAndUpdate({ _id: key }, { $inc: { count: 1 } }, { returnDocument: 'after', maxTimeMS: 2500 });
  }
  if (row && row.count > limit) {
    throw httpError(429, 'Too many messages. Please wait a little.', 'RATE_LIMITED', { retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) });
  }
}

async function rateLimit(userId, { perMinute, perDay }) {
  await hit(String(userId), MINUTE, perMinute, 'm');
  await hit(String(userId), DAY, perDay, 'd');
}

/** Uploads have their own, smaller budget. */
async function rateLimitFiles(userId, { filesPerMinute, filesPerDay }) {
  await hit(String(userId), MINUTE, filesPerMinute, 'fm');
  await hit(String(userId), DAY, filesPerDay, 'fd');
}

// ---------- input ----------
function readText(value, maxLength, { optional = false } = {}) {
  if (optional && (value === undefined || value === null)) return '';
  if (typeof value !== 'string') throw httpError(400, 'Write a message.', 'VALIDATION_ERROR');
  // Control characters out, whitespace runs kept short
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (!text && !optional) throw httpError(400, 'Write a message.', 'VALIDATION_ERROR');
  if (text.length > maxLength) throw httpError(400, `Messages are limited to ${maxLength} characters.`, 'MESSAGE_TOO_LONG');
  return text;
}

const readLocale = (value) => (value === 'en' ? 'en' : 'ar');

/** The ids of the photos / voice notes sent with a message (uploaded before, at most `max`). */
function readFileIds(value, max) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > max || value.some((id) => typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id))) {
    throw httpError(400, `Send at most ${max} files with a message.`, 'VALIDATION_ERROR');
  }
  return [...new Set(value)];
}

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const PAGE = /^\/[a-z0-9\-/]{0,120}$/i;
const CONTEXT_IDS = ['serviceId', 'providerId', 'bookingId', 'requestId', 'visitId', 'applicationId'];

/** The page the user is on, as the widget reports it. Data only: shapes the answer, never authorizes anything. */
function readContext(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const context = {};
  if (typeof raw.path === 'string' && PAGE.test(raw.path)) context.path = raw.path.replace(/\/+$/, '') || '/';
  if (typeof raw.pageKey === 'string' && /^[a-z][a-z0-9_.-]{0,40}$/i.test(raw.pageKey)) context.pageKey = raw.pageKey;
  for (const key of CONTEXT_IDS) {
    if (typeof raw[key] === 'string' && OBJECT_ID.test(raw[key])) context[key] = raw[key];
  }
  if (raw.idleSeconds !== undefined && Number.isFinite(Number(raw.idleSeconds))) context.idleSeconds = Math.min(Math.max(Math.round(Number(raw.idleSeconds)), 0), 3600);
  return context;
}

// ---------- emergencies ----------
// Clear danger words get a fixed answer at once (call 123), without waiting for the model. A false alarm only adds a
// reminder; the user can keep talking.
const normalize = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');

// Only acute, unambiguous signs: "after a stroke", "muscle spasm" or "an accident last year" are everyday
// physiotherapy requests and must reach the model, which is told what to do with urgent wording.
const EMERGENCY = [
  /مش (قادر|عارف|قادره|عارفه|قادرين) (ي|ا|ت|ن)?تنفس/, /(نفسه|نفسها|نفسي) (اتقطع|بيتقطع|مقطوع|واقف)/, /بيتخنق|بتتخنق/,
  /(اغمي|مغمي) (عليه|عليها|عليا|علي)/, /(فاقد|فاقده|فقد|فقدت) الوعي/,
  /نزيف (جامد|شديد|مش بيقف|مبيقفش)/, /(وجع|الم) (جامد |شديد )?في (صدري|صدره|صدرها)/,
  /بيتشنج|بتتشنج|تشنجات/, /(بلع|بلعت|شرب|شربت) (برشام|دوا كتير|كلور|جاز|سم)/,
  /انتحار|انتحر|(عايز|عاوز|عايزه|عاوزه) (اموت|انتحر)|هموت نفسي|اموت نفسي/,
  /can'?t breathe|not breathing|chest pain|unconscious|passed out|severe bleeding|heart attack|having a stroke|seizure|overdose|poisoned|suicid|kill myself/,
];

const isEmergency = (text) => {
  const value = normalize(text);
  return EMERGENCY.some((pattern) => pattern.test(value));
};

module.exports = { rateLimit, rateLimitFiles, readText, readFileIds, readLocale, readContext, isEmergency };
