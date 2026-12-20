// Reminders before a document runs out (checked every 6 hours, started by app.js):
//   * a provider's document with an expiry date (licence, syndicate card, ...): 30 days before, 7 days before, and
//     once when it has expired (only if it expired in the last 30 days, so old data is not flooded at start-up)
//   * a patient's national ID whose photo showed its expiry date (cardRead.cardExpiresAt): 30 days before and once
//     when it has expired
// Each reminder carries an eventKey (document or person + window + date), so it goes out once even with several
// servers, and a renewed document (new upload, new date) starts a fresh set. DOCUMENT_REMINDERS=off turns it off.
const { UserDocument } = require("../models/UserDocument");
const { sendNotification } = require("./notification.service");

const DAY = 24 * 60 * 60 * 1000;
const EVERY_MS = 6 * 60 * 60 * 1000;
const BATCH = 200;
const LIVE = ["pending", "pending_review", "accepted", "approved", "resubmitted_pending_review"];
const ID_CARD_TYPES = ["national_id_back", "national_id_front"];

// [key, from, to]: the expiry falls after now+from and at or before now+to
const PROVIDER_WINDOWS = [["expires_30d", 7 * DAY, 30 * DAY], ["expires_7d", 0, 7 * DAY], ["expired", -30 * DAY, 0]];
const CARD_WINDOWS = [["expires_30d", 0, 30 * DAY], ["expired", -30 * DAY, 0]];

const dayText = (date, locale) => new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Africa/Cairo" }).format(date);

const providerText = (window, labelAr, label, date) => {
  const ar = dayText(date, "ar-EG"), en = dayText(date, "en-GB");
  if (window === "expired") {
    return {
      title: "مستند انتهى", titleEn: "A document has expired",
      body: `${labelAr} انتهى يوم ${ar}. ارفع النسخة الجديدة عشان نراجعها وحسابك يفضل شغال.`,
      bodyEn: `Your ${label} expired on ${en}. Upload the renewed copy so we can review it and keep your account active.`
    };
  }
  const soon = window === "expires_7d";
  return {
    title: soon ? "مستند هينتهي خلال أسبوع" : "مستند هينتهي قريب",
    titleEn: soon ? "A document expires within a week" : "A document expires soon",
    body: `${labelAr} هينتهي يوم ${ar}. ارفع نسخة جديدة قبل الميعاد عشان حسابك يفضل شغال من غير توقف.`,
    bodyEn: `Your ${label} expires on ${en}. Upload a renewed copy before then to keep your account active.`
  };
};

const cardText = (window, date) => {
  const ar = dayText(date, "ar-EG"), en = dayText(date, "en-GB");
  return window === "expired"
    ? { title: "بطاقتك انتهت", titleEn: "Your ID card has expired",
        body: `بطاقة الرقم القومي اللي رفعتها انتهت يوم ${ar}. لما تجددها ارفع صورة البطاقة الجديدة من صفحة التوثيق.`,
        bodyEn: `The national ID you uploaded expired on ${en}. Once you renew it, upload the new card on the verification page.` }
    : { title: "بطاقتك قربت تنتهي", titleEn: "Your ID card expires soon",
        body: `بطاقة الرقم القومي اللي رفعتها هتنتهي يوم ${ar}. جددها قبل الميعاد، وارفع صورة الجديدة من صفحة التوثيق.`,
        bodyEn: `The national ID you uploaded expires on ${en}. Renew it in time and upload the new card on the verification page.` };
};

// The provider's own name for the document (their profession's rules), else the general name.
const defaultLabelFor = async (doc) => {
  const { DOCUMENT_TYPE_NAMES } = require("../config/documentRequirements");
  try {
    const rules = await require("./documentRules.service").getProviderDocumentRules(doc.userId);
    const rule = rules.find((r) => r.type === doc.documentType || r.legacyType === doc.documentType);
    if (rule) return { labelAr: rule.labelAr || rule.label, label: rule.label || rule.labelAr };
  } catch { /* fall back to the general name */ }
  const [labelAr, label] = DOCUMENT_TYPE_NAMES[doc.documentType] || ["مستند", "document"];
  return { labelAr, label };
};

const defaultFind = (filter, fields, limit) => UserDocument.find(filter).select(fields).sort({ _id: 1 }).limit(limit).lean();

// Every matching document, page by page (a page of already-reminded documents must not hide the next ones).
async function* matching(find, filter, fields) {
  let last = null;
  for (let page = 0; page < 50; page += 1) {
    const docs = await find(last ? { ...filter, _id: { $gt: last } } : filter, fields, BATCH);
    yield* docs;
    if (docs.length < BATCH) return;
    last = docs[docs.length - 1]._id;
  }
}

/** One pass. Returns how many reminders were sent (already-sent ones do not count). */
async function tick({ now = new Date(), find = defaultFind, notify = sendNotification, labelFor = defaultLabelFor } = {}) {
  const at = now.getTime();
  let sent = 0;
  for (const [window, from, to] of PROVIDER_WINDOWS) {
    const docs = matching(find, { isActiveVersion: true, status: { $in: LIVE }, expiresAt: { $gt: new Date(at + from), $lte: new Date(at + to) } },
      "userId documentType expiresAt");
    for await (const doc of docs) {
      const { labelAr, label } = await labelFor(doc);
      const stamp = new Date(doc.expiresAt);
      const result = await notify({
        userId: doc.userId, role: "provider", type: `document_${window}`, ...providerText(window, labelAr, label, stamp),
        referenceType: "verification", referenceId: doc._id, eventKey: `document_${window}:${doc._id}:${stamp.getTime()}`
      });
      if (result) sent += 1;
    }
  }
  for (const [window, from, to] of CARD_WINDOWS) {
    const docs = matching(find, { isActiveVersion: true, documentType: { $in: ID_CARD_TYPES },
      "cardRead.cardExpiresAt": { $gt: new Date(at + from), $lte: new Date(at + to) } }, "userId cardRead.cardExpiresAt");
    const seen = new Set();
    for await (const doc of docs) {
      const stamp = new Date(doc.cardRead.cardExpiresAt);
      const key = `id_card_${window}:${doc.userId}:${stamp.getTime()}`; // front and back say the same date: one reminder
      if (seen.has(key)) continue;
      seen.add(key);
      const result = await notify({
        userId: doc.userId, role: "patient", type: `document_id_card_${window}`, ...cardText(window, stamp),
        referenceType: "verification", referenceId: null, eventKey: key
      });
      if (result) sent += 1;
    }
  }
  return sent;
}

let timer = null;
let initialTimer = null;
let running = false;

const start = () => {
  if (timer || process.env.DOCUMENT_REMINDERS === "off") return;
  const run = async () => {
    if (running) return;
    running = true;
    try { await tick(); } catch (error) { console.error("Document expiry reminders failed", error.code || error.name); }
    finally { running = false; }
  };
  timer = setInterval(run, EVERY_MS);
  timer.unref?.();
  initialTimer = setTimeout(run, 60 * 1000);
  initialTimer.unref?.();
};

const stop = () => {
  if (timer) clearInterval(timer);
  if (initialTimer) clearTimeout(initialTimer);
  timer = initialTimer = null;
};

module.exports = { tick, start, stop, PROVIDER_WINDOWS, CARD_WINDOWS };
