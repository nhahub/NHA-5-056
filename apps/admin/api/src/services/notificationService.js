// In-app notifications: inserts one row in `notifications` from a template (constants/notificationTemplates.js).
// It NEVER throws: a duplicate eventKey (the event was already notified) is ignored, any other problem is logged.
//   await notificationService.notify(userId, 'application_decision', { variant: 'approved', entityType, entityId, eventKey, vars })
//   await notificationService.notifyProvider(providerProfileId, ...)   same, for the account behind a provider profile
//   await notificationService.notifyPatient(patientProfileId, ...)     same, for the account behind a patient profile
// vars may hold raw values: scheduledAt (Date), meetingUrl / location, serviceName, amountPiastres, reason ...

const Notification = require('../models/notificationModel');
const ProviderProfile = require('../models/providerProfileModel');
const PatientProfile = require('../models/patientProfileModel');
const templates = require('../constants/notificationTemplates');

const dateFormat = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Cairo' });
const moneyFormat = new Intl.NumberFormat('ar-EG');

const formatDate = (date, locale = 'ar-EG', timeZone = 'Africa/Cairo') => {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeStyle: 'short', timeZone: timeZone || 'Africa/Cairo' }).format(new Date(date));
  } catch {
    return dateFormat.format(new Date(date));
  }
};
const formatEgp = (piastres) => (Number.isFinite(piastres) ? moneyFormat.format(piastres / 100) : '');

// The values a template can use, built from the raw vars
const buildVars = (vars = {}) => {
  let where = '';
  let whereEn = '';
  if (vars.meetingUrl) {
    where = vars.meetingPlatform ? `الرابط (${vars.meetingPlatform}): ${vars.meetingUrl}` : `الرابط: ${vars.meetingUrl}`;
    whereEn = vars.meetingPlatform ? `Meeting link (${vars.meetingPlatform}): ${vars.meetingUrl}` : `Meeting link: ${vars.meetingUrl}`;
  } else if (vars.location) {
    const placeParts = [vars.locationName, vars.location, vars.governorate].filter(Boolean).join(' — ');
    where = `المكان: ${placeParts}`;
    whereEn = `Location: ${placeParts}`;
  }
  const tz = vars.timezone || 'Africa/Cairo';
  const rawAppId = vars.applicationId ? String(vars.applicationId) : '';
  const applicationIdShort = vars.applicationIdShort || (rawAppId ? rawAppId.slice(-6).toUpperCase() : '');
  const cleanReason = typeof vars.reason === 'string' ? vars.reason.trim() : '';
  return {
    ...vars,
    applicationIdShort,
    reasonLine: cleanReason ? `السبب: ${cleanReason}.` : 'يرجى التواصل مع الإدارة لمزيد من التفاصيل.',
    reasonLineEn: cleanReason ? `Reason: ${cleanReason}.` : 'Please review your application details for more information.',
    when: vars.when ?? formatDate(vars.scheduledAt, 'ar-EG', tz),
    whenEn: vars.whenEn ?? formatDate(vars.scheduledAt, 'en-US', tz),
    where: vars.where ?? where,
    whereEn: vars.whereEn ?? whereEn,
    forService: vars.serviceName ? ` لخدمة «${vars.serviceName}»` : '',
    forServiceEn: vars.serviceNameEn || vars.serviceName ? ` for "${vars.serviceNameEn || vars.serviceName}"` : '',
    serviceNameEn: vars.serviceNameEn || vars.serviceName || '',
    documentLabelEn: vars.documentLabelEn || vars.documentLabel || '',
    nextStepEn: vars.nextStepEn || vars.nextStep || '',
    examTitleEn: vars.examTitleEn || vars.examTitle || '',
    amountEgp: vars.amountEgp ?? formatEgp(vars.amountPiastres),
  };
};

const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, name) => (vars[name] == null ? '' : String(vars[name])));

const notify = async (userId, type, { variant = 'default', entityType, entityId, eventKey, vars } = {}) => {
  try {
    const template = templates[type]?.[variant];
    if (!template) throw new Error(`no template for ${type}/${variant}`);
    const values = buildVars(vars);
    await Notification.create({
      userId,
      type,
      title: fill(template.title, values).slice(0, 140),
      body: fill(template.body, values).slice(0, 500),
      ...(template.titleEn ? { titleEn: fill(template.titleEn, values).slice(0, 140) } : {}),
      ...(template.bodyEn ? { bodyEn: fill(template.bodyEn, values).slice(0, 500) } : {}),
      entityType,
      entityId,
      eventKey,
    });
  } catch (err) {
    if (err.code === 11000) return; // this event was already notified
    console.error(`NOTIFY FAILED: ${type}`, err.message);
  }
};

// The notifications of a provider or a patient go to the user account behind the profile. Never throws either:
// the decision it reports is already saved, so a failed lookup must not turn the answer into an error.
const notifyOwnerOf = async (ProfileModel, profileId, type, options) => {
  let userId;
  try {
    userId = (await ProfileModel.findById(profileId).select('userId').lean())?.userId;
  } catch (err) {
    console.error(`NOTIFY FAILED: ${type}`, err.message);
    return;
  }
  await notify(userId, type, options);
};
const notifyProvider = (providerProfileId, type, options) => notifyOwnerOf(ProviderProfile, providerProfileId, type, options);
const notifyPatient = (patientProfileId, type, options) => notifyOwnerOf(PatientProfile, patientProfileId, type, options);

// The eventKey of an admin decision: <type>:<entityId>:<decision time in ms> (SCHEMA.md section 8)
const eventKey = (type, entityId, decisionDate) => `${type}:${entityId}:${new Date(decisionDate).getTime()}`;

module.exports = { notify, notifyProvider, notifyPatient, eventKey, formatDate, formatEgp };
