// Moves the shared database from schema v2 to v3 (docs/database/SCHEMA.md, section 11) WITHOUT deleting anything.
//   npm run migrate:v3                 dry run: prints what would change, writes nothing (the default)
//   npm run migrate:v3 -- --apply      writes the changes
//   npm run migrate:v3 -- --apply --create-drafts
//                                      also turns each old provider-created service title into a DRAFT catalog
//                                      service for the admin to review (never published automatically)
// Safe to run again: every step only touches rows that are not migrated yet.
//
// What it does
//   1. Provider types: status from isActive, visible in registration, default verification rules, and the document
//      requirements of the old fixed lists (so documents already uploaded keep counting).
//   2. Catalog: v1 rows without a code -> archived; v2 rows -> status published + assessment + pricing (min price =
//      the old priceReference.min) + visibility; uncategorized services go to a "General services" category.
//   3. Service applications: requested -> submitted, in_assessment -> assessment_scheduled / assessment_pending, with
//      their assessment and requirements state; approved rows keep their approval (they passed the old exam).
//      Nobody is approved for anything new.
//   4. Old provider-created services (the v1 `services` rows): archived (hidden). Their bookings are untouched.
//   5. Patient requests: type public, the offers count.
//   6. A report of duplicates that would stop the new unique indexes (offers, bookings): fix them by hand first.
// It never deletes a row, a booking, a document or an exam result.
const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const Profession = require('../models/professionModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ServiceCategory = require('../models/serviceCategoryModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const PracticalExam = require('../models/practicalExamModel');

loadEnv();

const APPLY = process.argv.includes('--apply');
const CREATE_DRAFTS = process.argv.includes('--create-drafts');
const db = () => mongoose.connection.db;
const report = [];
const log = (line) => {
  report.push(line);
  console.log(line);
};

// The documents of the old fixed lists (apps/client/api/src/config/documentRequirements.js), with Arabic names
const DOC = (key, nameAr, nameEn, legacyType, required = true) => ({ key, nameAr, nameEn, legacyType, required });
const LEGACY_REQUIREMENTS = {
  nurse: [
    DOC('national_id_front', 'بطاقة الرقم القومي (وش)', 'National ID - front', 'national_id'),
    DOC('national_id_back', 'بطاقة الرقم القومي (ضهر)', 'National ID - back', 'national_id'),
    DOC('nursing_graduation_certificate', 'شهادة التخرج (تمريض)', 'Nursing graduation certificate', 'degree'),
    DOC('nursing_practice_license', 'ترخيص مزاولة مهنة التمريض', 'Nursing practice license', 'license'),
    DOC('nursing_syndicate_card', 'كارنيه نقابة التمريض', 'Nursing syndicate card', 'syndicate_card'),
    DOC('nursing_internship_certificate', 'شهادة الامتياز / التدريب', 'Internship certificate', 'internship', false),
    DOC('bls_certificate', 'شهادة BLS', 'BLS certificate', 'bls'),
    DOC('experience_certificate', 'شهادات الخبرة', 'Experience certificates', 'experience', false),
    DOC('additional_training_certificate', 'شهادات تدريب إضافية', 'Additional training certificates', 'certificate', false),
  ],
  physiotherapist: [
    DOC('national_id_front', 'بطاقة الرقم القومي (وش)', 'National ID - front', 'national_id'),
    DOC('national_id_back', 'بطاقة الرقم القومي (ضهر)', 'National ID - back', 'national_id'),
    DOC('pt_graduation_certificate', 'شهادة بكالوريوس العلاج الطبيعي', 'Physical therapy degree', 'degree'),
    DOC('pt_internship_certificate', 'شهادة الامتياز', 'Internship certificate', 'internship'),
    DOC('pt_practice_license', 'ترخيص مزاولة المهنة', 'Practice license', 'license'),
    DOC('pt_syndicate_card', 'كارنيه نقابة العلاج الطبيعي', 'Syndicate card', 'syndicate_card'),
    DOC('bls_certificate', 'شهادة BLS', 'BLS certificate', 'bls'),
    DOC('experience_certificate', 'شهادات الخبرة', 'Experience certificates', 'experience', false),
    DOC('postgraduate_specialization_certificate', 'شهادات الدراسات العليا والتخصص', 'Postgraduate certificates', 'certificate', false),
  ],
};
const TYPE_NAMES = {
  national_id: ['بطاقة الرقم القومي', 'National ID'],
  degree: ['شهادة التخرج', 'Graduation certificate'],
  internship: ['شهادة الامتياز', 'Internship certificate'],
  license: ['ترخيص مزاولة المهنة', 'Practice license'],
  syndicate_card: ['كارنيه النقابة', 'Syndicate card'],
  bls: ['شهادة BLS', 'BLS certificate'],
  experience: ['شهادة الخبرة', 'Experience certificate'],
  certificate: ['شهادة', 'Certificate'],
  other: ['مستند آخر', 'Other document'],
};

const legacyRequirementsFor = (profession) => {
  const key = profession.code || '';
  const name = `${profession.nameEn || ''} ${profession.name || ''}`;
  const list =
    LEGACY_REQUIREMENTS[key] ||
    (/nurs/i.test(name) ? LEGACY_REQUIREMENTS.nurse : null) ||
    (/physio|physical/i.test(name) ? LEGACY_REQUIREMENTS.physiotherapist : null);
  const docs = list || (profession.requiredDocumentTypes || ['national_id']).map((type) => DOC(type, ...TYPE_NAMES[type] || [type, type], type));
  return docs.map((doc, index) => ({
    ...doc,
    acceptedFormats: ['pdf', 'jpg', 'jpeg', 'png'],
    maxSizeMb: 5,
    expiryRequired: false,
    displayOrder: index,
  }));
};

const write = async (collection, filter, update, label) => {
  if (!APPLY) return;
  await db().collection(collection).updateOne(filter, update);
  if (label) report.push(`  wrote: ${label}`);
};

// ---------- 1. provider types ----------
const migrateProfessions = async () => {
  const rows = await db().collection('professions').find({}).toArray();
  let changed = 0;
  for (const row of rows) {
    const set = {};
    if (!row.status) set.status = row.isActive === false ? 'inactive' : 'active';
    if (row.visibleInRegistration === undefined) set.visibleInRegistration = true;
    if (!row.verification) {
      set.verification = {
        documentReviewRequired: true,
        interviewRequired: true,
        interviewMode: 'both',
        interviewDurationMinutes: 30,
        allowRescheduling: true,
      };
    }
    if (!Array.isArray(row.documentRequirements) || !row.documentRequirements.length) {
      set.documentRequirements = legacyRequirementsFor(row);
    }
    if (row.displayOrder === undefined) set.displayOrder = 0;
    if (!row.nameAr && row.name) set.nameAr = row.name;
    if (!row.nameEn && row.name) set.nameEn = row.name;
    if (Object.keys(set).length) {
      changed += 1;
      log(`[provider type] ${row.code || row.name || row._id}: ${Object.keys(set).join(', ')}`);
      await write('professions', { _id: row._id }, { $set: set });
    }
    if (!row.code) log(`  ! ${row.name || row._id} has no code: give it one in the admin (Provider types) to manage it`);
  }
  log(`Provider types: ${changed} of ${rows.length} to migrate`);
};

// ---------- 2. catalog ----------
const migrateCatalog = async () => {
  const rows = await db().collection('servicecatalogs').find({}).toArray();
  let changed = 0;
  let uncategorized = [];
  for (const row of rows) {
    const set = {};
    if (!row.code) {
      if (row.status !== 'archived') {
        set.status = 'archived';
        set.isActive = false;
        set.archivedAt = new Date();
      }
    } else {
      if (!row.status) set.status = 'published';
      if (!row.visibility) set.visibility = 'public';
      if (!row.assessment || typeof row.assessment.required !== 'boolean') {
        set.assessment = { ...(row.assessment || {}), required: row.requiresPracticalExam !== false, defaultType: row.assessment?.defaultType || 'practical' };
      }
      if (!row.pricing || row.pricing.minPrice === undefined) {
        set.pricing = {
          ...(row.pricing || {}),
          minPrice: row.priceReference?.min || 0,
          currency: 'EGP',
          unit: row.pricing?.unit || 'visit',
          estimatedDurationMinutes: row.pricing?.estimatedDurationMinutes || (row.durationOptions && row.durationOptions[0]) || 60,
          deliveryType: row.pricing?.deliveryType || 'home_visit',
        };
        if (!(row.priceReference?.min > 0)) log(`  ! ${row.code}: no old price: set its minimum price in the admin before patients can request it`);
      }
      if (!row.shortDescriptionAr && row.descriptionAr) set.shortDescriptionAr = String(row.descriptionAr).slice(0, 300);
      if (!row.shortDescriptionEn && row.descriptionEn) set.shortDescriptionEn = String(row.descriptionEn).slice(0, 300);
      if (!row.categoryId && (row.status || 'published') !== 'archived') uncategorized.push(row._id);
    }
    if (Object.keys(set).length) {
      changed += 1;
      log(`[service] ${row.code || row.name || row._id}: ${Object.keys(set).join(', ')}`);
      await write('servicecatalogs', { _id: row._id }, { $set: set });
    }
  }
  if (uncategorized.length) {
    log(`Services without a category: ${uncategorized.length} -> category "general" (rename it or move them in the admin)`);
    if (APPLY) {
      const general = await ServiceCategory.findOneAndUpdate(
        { code: 'general' },
        { $setOnInsert: { code: 'general', nameAr: 'خدمات عامة', nameEn: 'General services', isActive: true, displayOrder: 99 } },
        { upsert: true, returnDocument: 'after' }
      );
      await db().collection('servicecatalogs').updateMany({ _id: { $in: uncategorized } }, { $set: { categoryId: general._id } });
    }
  }
  log(`Catalog: ${changed} of ${rows.length} to migrate`);
};

// ---------- 3b. bilingual additional requirements ----------
// Early v3 rows stored `requirementsDetail.additional` as plain strings. Convert them to { nameEn, nameAr } objects
// (the original text kept as English) so both languages can be edited. Nothing is deleted or machine-translated.
const toBilingualAdditional = (list) =>
  (Array.isArray(list) ? list : [])
    .map((item) => {
      if (typeof item === 'string') {
        const text = item.trim().slice(0, 300);
        return text ? { nameEn: text, nameAr: '' } : null;
      }
      if (!item || typeof item !== 'object') return null;
      const nameEn = typeof item.nameEn === 'string' ? item.nameEn : '';
      const nameAr = typeof item.nameAr === 'string' ? item.nameAr : '';
      return nameEn || nameAr ? { nameEn, nameAr } : null;
    })
    .filter(Boolean);

const migrateAdditionalRequirements = async () => {
  const rows = await db()
    .collection('servicecatalogs')
    .find({ 'requirementsDetail.additional': { $type: 'string' } })
    .project({ code: 1, requirementsDetail: 1 })
    .toArray();
  let changed = 0;
  for (const row of rows) {
    const converted = toBilingualAdditional(row.requirementsDetail?.additional);
    if (!converted.length) continue;
    changed += 1;
    log(`[service] ${row.code || row._id}: additional requirements -> bilingual (${converted.length})`);
    await write('servicecatalogs', { _id: row._id }, { $set: { 'requirementsDetail.additional': converted } });
  }
  log(`Additional requirements: ${changed} of ${rows.length} to convert`);
};

// ---------- 3. service applications ----------
const migrateApplications = async () => {
  const rows = await db().collection('providerserviceaccesses').find({}).toArray();
  const catalogs = new Map((await db().collection('servicecatalogs').find({}).project({ requiresPracticalExam: 1, assessment: 1 }).toArray()).map((c) => [String(c._id), c]));
  let changed = 0;
  for (const row of rows) {
    const catalog = catalogs.get(String(row.catalogId)) || {};
    const required = typeof catalog.assessment?.required === 'boolean' ? catalog.assessment.required : catalog.requiresPracticalExam !== false;
    const type = row.assessment?.type || (required ? catalog.assessment?.defaultType || 'practical' : 'none');
    const set = {};
    let nextStatus = row.status;
    if (row.status === 'requested') {
      nextStatus = 'submitted';
      set.requirementsStatus = 'pending';
    } else if (row.status === 'in_assessment') {
      const exam = await PracticalExam.findOne({ serviceAccessId: row._id }).sort({ createdAt: -1 }).lean();
      if (exam && ['scheduled', 'confirmed'].includes(exam.status)) nextStatus = 'assessment_scheduled';
      else if (exam && exam.result === 'passed') nextStatus = 'passed';
      else if (exam && exam.result === 'failed') nextStatus = 'failed';
      else nextStatus = 'assessment_pending';
      set.requirementsStatus = 'met';
      set.assessment = {
        type,
        overridden: false,
        status: ['passed', 'failed'].includes(nextStatus) ? 'completed' : nextStatus === 'assessment_scheduled' ? 'scheduled' : 'pending',
        result: exam?.result && exam.result !== 'pending' ? exam.result : 'pending',
        ...(exam ? { practicalExamId: exam._id } : {}),
      };
    } else if (row.status === 'approved') {
      if (!row.requirementsStatus) set.requirementsStatus = 'met';
      if (!row.approvedAt && row.reviewedAt) set.approvedAt = row.reviewedAt;
      if (!row.assessment) set.assessment = { type, overridden: false, status: 'completed', result: 'passed' };
    }
    if (!row.assessment && !set.assessment && ['requested', 'rejected', 'revoked'].includes(row.status)) {
      set.assessment = { type, overridden: false, status: 'pending', result: 'pending' };
    }
    if (nextStatus !== row.status) set.status = nextStatus;
    if (!row.requestedAt) set.requestedAt = row.createdAt || new Date();
    if (Object.keys(set).length) {
      changed += 1;
      log(`[application] ${row._id}: ${row.status} -> ${nextStatus} (${Object.keys(set).join(', ')})`);
      const update = { $set: set };
      if (nextStatus !== row.status) {
        update.$push = { history: { status: nextStatus, at: new Date(), actor: 'system', note: `migrated from v2 (${row.status})` } };
      }
      await write('providerserviceaccesses', { _id: row._id, status: row.status }, update);
    }
    if (row.status === 'not_requested') log(`  ! ${row._id} has the v1 status not_requested: left as it is`);
  }
  log(`Service applications: ${changed} of ${rows.length} to migrate`);
};

// ---------- 4. old provider-created services ----------
const slug = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

const archiveProviderServices = async () => {
  const legacy = await db().collection('services').find({ publicationStatus: { $exists: true }, legacyArchivedAt: { $exists: false } }).toArray();
  log(`Old provider-created services to archive: ${legacy.length} (their bookings are kept)`);
  for (const row of legacy) {
    await write('services', { _id: row._id }, { $set: { legacyArchivedAt: new Date(), publicationStatus: 'archived' } });
  }
  if (!CREATE_DRAFTS || !legacy.length) return;
  // one DRAFT per distinct title: the admin reviews, completes and publishes it (or archives it)
  const byTitle = new Map();
  legacy.forEach((row) => {
    const key = String(row.title || '').trim().toLowerCase();
    if (!key) return;
    const entry = byTitle.get(key) || { title: row.title.trim(), description: row.description, professions: new Set(), prices: [] };
    if (row.professionId) entry.professions.add(String(row.professionId));
    if (row.price > 0) entry.prices.push(row.price);
    byTitle.set(key, entry);
  });
  let index = 0;
  for (const entry of byTitle.values()) {
    index += 1;
    const code = `legacy-${slug(entry.title) || 'service'}-${index}`.slice(0, 40);
    const exists = await ServiceCatalog.exists({ code });
    log(`[draft] ${code}: "${entry.title}"${exists ? ' (already there)' : ''}`);
    if (!APPLY || exists || !entry.professions.size) continue;
    await db().collection('servicecatalogs').insertOne({
      code,
      nameAr: entry.title.slice(0, 100),
      nameEn: entry.title.slice(0, 100),
      descriptionAr: entry.description ? String(entry.description).slice(0, 3000) : undefined,
      professionIds: [...entry.professions].slice(0, 10).map((id) => new mongoose.Types.ObjectId(id)),
      status: 'draft',
      isActive: true,
      requiresPracticalExam: true,
      assessment: { required: true, defaultType: 'practical' },
      pricing: { minPrice: entry.prices.length ? Math.min(...entry.prices) : 0, currency: 'EGP', unit: 'visit', estimatedDurationMinutes: 60, deliveryType: 'home_visit' },
      visibility: 'public',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
};

// ---------- 5. patient requests ----------
const migrateRequests = async () => {
  const collection = db().collection('Patient_Requests');
  const missingType = await collection.countDocuments({ type: { $exists: false } });
  log(`Patient requests without a type: ${missingType} -> public`);
  if (APPLY && missingType) await collection.updateMany({ type: { $exists: false } }, { $set: { type: 'public' } });
  const counts = await db()
    .collection('offers')
    .aggregate([{ $match: { status: { $in: ['sent', 'accepted'] } } }, { $group: { _id: '$requestId', n: { $sum: 1 } } }])
    .toArray();
  log(`Offers counts to write: ${counts.length}`);
  if (APPLY) {
    for (const row of counts) await collection.updateOne({ _id: row._id, offersCount: { $exists: false } }, { $set: { offersCount: row.n } });
  }
};

// ---------- 6. duplicates that stop the new unique indexes ----------
const reportDuplicates = async () => {
  const acceptedTwice = await db()
    .collection('offers')
    .aggregate([{ $match: { status: 'accepted' } }, { $group: { _id: '$requestId', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }])
    .toArray();
  const bookedTwice = await db()
    .collection('bookings')
    .aggregate([{ $match: { requestId: { $type: 'objectId' } } }, { $group: { _id: '$requestId', n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }])
    .toArray();
  log(`Requests with more than one accepted offer: ${acceptedTwice.length}${acceptedTwice.length ? ` (${acceptedTwice.map((r) => r._id).join(', ')})` : ''}`);
  log(`Requests with more than one booking: ${bookedTwice.length}${bookedTwice.length ? ` (${bookedTwice.map((r) => r._id).join(', ')})` : ''}`);
  if (acceptedTwice.length || bookedTwice.length) {
    log('  ! the unique indexes one_accepted_offer_per_request / one_booking_per_request cannot be built until these are fixed by hand');
  }
};

runWithDatabase('migrate:v3', async () => {
  log(`Schema v3 migration - ${APPLY ? 'APPLY (writing)' : 'DRY RUN (nothing is written; add --apply to write)'}`);
  await migrateProfessions();
  await migrateCatalog();
  await migrateAdditionalRequirements();
  await migrateApplications();
  await archiveProviderServices();
  await migrateRequests();
  await reportDuplicates();
  if (APPLY) {
    // the new collections' indexes (servicecategories, onlineexams, examattempts) and the changed ones
    await Promise.all([ServiceCategory.createIndexes(), ServiceCatalog.createIndexes(), ProviderServiceAccess.createIndexes(), Profession.createIndexes()]);
    await Promise.all([require('../models/onlineExamModel').createIndexes(), require('../models/examAttemptModel').createIndexes()]);
    log('Indexes: created');
  }
  log(APPLY ? 'Done.' : 'Dry run finished. Run again with --apply to write these changes.');
});
