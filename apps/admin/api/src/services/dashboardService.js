// The admin home page (GET /api/v1/dashboard): a registry of sections, each { key, allowed(staff), load(staff) }.
// A section appears only when allowed(staff) is true; load returns a plain object, using counts and indexed queries
// only (no query inside a loop). The sections load in parallel; one that fails answers { unavailable: true } and is
// logged, so the dashboard never fails because of one section. Sections the staff may not see are absent, not empty.
// How later steps plug in: each adds ONE object to SECTIONS, nothing else changes:
//   Step 12 adds patients, Steps 13 and 14 add services, Step 15 adds balance and commission, Step 16 adds bookings.

const mongoose = require('mongoose');
const ProviderApplication = require('../models/providerApplicationModel');
const ProviderProfile = require('../models/providerProfileModel');
const ProviderDocument = require('../models/providerDocumentModel');
const Interview = require('../models/interviewModel');
const PracticalExam = require('../models/practicalExamModel');
const PatientProfile = require('../models/patientProfileModel');
const PatientVerification = require('../models/patientVerificationModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const Service = require('../models/serviceModel');
const BankTopup = require('../models/bankTopupModel');
const Booking = require('../models/bookingModel');
const commissionService = require('./commissionService');
const Staff = require('../models/staffModel');
const AuditLog = require('../models/auditLogModel');
const { DAY } = require('../utils/time');
const { OPEN_ACCESS_STATUSES } = require('../constants');

const { trusted } = mongoose;

// Provider names for many applications at once
const providerNamesByApplication = async (applicationIds) => {
  const apps = await ProviderApplication.find({ _id: trusted({ $in: applicationIds }) }).select('providerId').lean();
  const profiles = await ProviderProfile.find({ _id: trusted({ $in: apps.map((a) => a.providerId) }) })
    .select('fullName')
    .lean();
  const nameOf = new Map(profiles.map((p) => [String(p._id), p.fullName]));
  return new Map(apps.map((a) => [String(a._id), nameOf.get(String(a.providerId)) || null]));
};

const SECTIONS = [
  {
    key: 'providers',
    allowed: (staff) => staff.hasPermission('providers'),
    load: async () => {
      const counted = ['submitted', 'under_review', 'interview_required', 'approved', 'rejected']; // drafts never count
      const [byStatus, openIds, oldest] = await Promise.all([
        ProviderApplication.aggregate([{ $match: { status: { $in: counted } } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
        ProviderApplication.distinct('_id', { status: trusted({ $in: ['under_review', 'interview_required'] }) }),
        ProviderApplication.findOne({ status: 'submitted' }).sort({ submittedAt: 1, _id: 1 }).select('submittedAt').lean(),
      ]);
      const applications = Object.fromEntries(counted.map((status) => [status, 0]));
      byStatus.forEach((row) => {
        applications[row._id] = row.n;
      });
      const pendingDocuments = await ProviderDocument.countDocuments({
        applicationId: trusted({ $in: openIds }),
        status: 'pending',
      });
      return { applications, pendingDocuments, oldestWaitingSubmittedAt: oldest ? oldest.submittedAt : null };
    },
  },
  {
    key: 'assessments',
    allowed: (staff) => staff.hasPermission('providers'),
    load: async () => {
      const now = new Date();
      const soon = { status: 'scheduled', scheduledAt: trusted({ $gte: now, $lt: new Date(now.getTime() + 7 * DAY) }) };
      const late = { status: 'scheduled', scheduledAt: trusted({ $lt: now }) };
      // only the application's own exams (the exam of a service is counted in the services section, Step 14)
      const ownExams = { serviceAccessId: null };
      const [interviews, exams, overdueInterviews, overdueExams] = await Promise.all([
        Interview.find(soon).sort({ scheduledAt: 1, _id: 1 }).limit(10).lean(),
        PracticalExam.find({ ...soon, ...ownExams }).sort({ scheduledAt: 1, _id: 1 }).limit(10).lean(),
        Interview.countDocuments(late),
        PracticalExam.countDocuments({ ...late, ...ownExams }),
      ]);
      const items = [
        ...interviews.map((i) => ({ kind: 'interview', item: i, type: i.interviewType })),
        ...exams.map((e) => ({ kind: 'exam', item: e, type: e.examType })),
      ]
        .sort((a, b) => a.item.scheduledAt - b.item.scheduledAt)
        .slice(0, 10);
      const names = await providerNamesByApplication(items.map((x) => x.item.applicationId));
      return {
        upcoming: items.map(({ kind, item, type }) => ({
          kind,
          id: item._id,
          applicationId: item.applicationId,
          providerName: names.get(String(item.applicationId)) || null,
          scheduledAt: item.scheduledAt,
          type,
        })),
        overdue: overdueInterviews + overdueExams,
      };
    },
  },
  {
    key: 'patients',
    allowed: (staff) => staff.hasPermission('patients'),
    // Submissions waiting for a decision, and patients by their latest decision (patientprofiles.identityStatus)
    load: async () => {
      const [pendingVerifications, oldest, verifiedTotal, rejectedTotal] = await Promise.all([
        PatientVerification.countDocuments({ status: 'pending' }),
        PatientVerification.findOne({ status: 'pending' }).sort({ createdAt: 1, _id: 1 }).select('createdAt').lean(),
        PatientProfile.countDocuments({ identityStatus: 'verified' }),
        PatientProfile.countDocuments({ identityStatus: 'rejected' }),
      ]);
      return { pendingVerifications, oldestPendingAt: oldest ? oldest.createdAt : null, verifiedTotal, rejectedTotal };
    },
  },
  {
    key: 'services',
    allowed: (staff) => staff.hasPermission('services'),
    // The catalog (Step 13), the providers' service requests and the exams of a service (Step 14)
    load: async () => {
      const now = new Date();
      const serviceExam = { status: 'scheduled', serviceAccessId: trusted({ $ne: null }) };
      const soon = { ...serviceExam, scheduledAt: trusted({ $gte: now, $lt: new Date(now.getTime() + 7 * DAY) }) };
      const late = { ...serviceExam, scheduledAt: trusted({ $lt: now }) };
      const [
        catalogActive,
        catalogInactive,
        requested,
        inAssessment,
        applicationsPendingReview,
        applicationsActionRequired,
        assessmentsNeedsScheduling,
        assessmentsScheduled,
        oldestOpen,
        approvedTotal,
        publishedCards,
        upcoming,
        overdueExams,
      ] = await Promise.all([
          ServiceCatalog.countDocuments({ isActive: true }),
          ServiceCatalog.countDocuments({ isActive: false }),
          // v3: "requested" = waiting for review, "in assessment" = requirements met and being assessed
          ProviderServiceAccess.countDocuments({
            status: trusted({ $in: ['new', 'requested', 'submitted', 'under_review', 'action_required', 'resubmitted_pending_review', 'requirements_incomplete'] }),
          }),
          ProviderServiceAccess.countDocuments({
            status: trusted({ $in: ['in_assessment', 'assessment_pending', 'assessment_scheduled', 'assessment_in_progress', 'passed', 'failed'] }),
          }),
          ProviderServiceAccess.countDocuments({
            status: trusted({ $in: ['new', 'requested', 'submitted', 'under_review', 'action_required', 'resubmitted_pending_review', 'requirements_incomplete'] }),
          }),
          ProviderServiceAccess.countDocuments({
            status: trusted({ $in: ['action_required', 'requirements_incomplete'] }),
          }),
          ProviderServiceAccess.countDocuments({
            status: 'assessment_pending',
            'assessment.type': trusted({ $ne: 'none' }),
          }),
          ProviderServiceAccess.countDocuments({
            status: trusted({ $in: ['in_assessment', 'assessment_scheduled', 'assessment_in_progress'] }),
          }),
          ProviderServiceAccess.findOne({ status: trusted({ $in: OPEN_ACCESS_STATUSES }) })
            .sort({ requestedAt: 1, _id: 1 })
            .select('requestedAt')
            .lean(),
          ProviderServiceAccess.countDocuments({ status: 'approved' }),
          Service.countDocuments({ status: 'published' }),
          PracticalExam.find(soon).sort({ scheduledAt: 1, _id: 1 }).limit(10).select('serviceAccessId scheduledAt examType').lean(),
          PracticalExam.countDocuments(late),
        ]);

      // Names for the upcoming exams: their accesses, then the providers and the catalog items (batched)
      const accesses = await ProviderServiceAccess.find({ _id: trusted({ $in: upcoming.map((e) => e.serviceAccessId) }) })
        .select('providerId catalogId')
        .lean();
      const [providers, catalogs] = await Promise.all([
        ProviderProfile.find({ _id: trusted({ $in: accesses.map((a) => a.providerId) }) }).select('fullName').lean(),
        ServiceCatalog.find({ _id: trusted({ $in: accesses.map((a) => a.catalogId) }) }).select('nameAr').lean(),
      ]);
      const accessOf = new Map(accesses.map((a) => [String(a._id), a]));
      const nameOf = new Map(providers.map((p) => [String(p._id), p.fullName]));
      const serviceOf = new Map(catalogs.map((c) => [String(c._id), c.nameAr]));

      return {
        catalogActive,
        catalogInactive,
        accessOpen: { requested, inAssessment },
        applicationsPendingReview,
        applicationsActionRequired,
        assessmentsNeedsScheduling,
        assessmentsScheduled,
        oldestOpenRequestedAt: oldestOpen ? oldestOpen.requestedAt : null,
        approvedTotal,
        publishedCards,
        upcomingExams: upcoming.map((exam) => {
          const access = accessOf.get(String(exam.serviceAccessId));
          return {
            id: exam._id,
            serviceAccessId: exam.serviceAccessId,
            providerName: access ? nameOf.get(String(access.providerId)) || null : null,
            serviceName: access ? serviceOf.get(String(access.catalogId)) || null : null,
            scheduledAt: exam.scheduledAt,
            type: exam.examType,
          };
        }),
        overdueExams,
      };
    },
  },
  {
    key: 'balance',
    allowed: (staff) => staff.hasPermission('balance'),
    // Money waiting to be matched (piastres), and providers who cannot accept work (balance <= 0).
    // No index on balance on purpose (SCHEMA.md has none): at this size a count is fine; if it gets slow, propose
    // an index in SCHEMA.md.
    load: async () => {
      const [pendingTopups, oldest, sumRows, providersZeroOrNegative] = await Promise.all([
        BankTopup.countDocuments({ status: 'pending' }),
        BankTopup.findOne({ status: 'pending' }).sort({ createdAt: 1, _id: 1 }).select('createdAt').lean(),
        BankTopup.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]),
        ProviderProfile.countDocuments({ balance: trusted({ $lte: 0 }) }),
      ]);
      return {
        pendingTopups,
        oldestPendingTopupAt: oldest ? oldest.createdAt : null,
        pendingTopupsAmount: sumRows[0]?.sum || 0,
        providersZeroOrNegative,
      };
    },
  },
  {
    key: 'commission',
    allowed: (staff) => staff.hasPermission('commission'),
    load: async () => {
      const { rate, percent } = await commissionService.current();
      return { rate, percent };
    },
  },
  {
    key: 'bookings',
    allowed: (staff) => staff.hasPermission('bookings'),
    // Read only. There is no cancelledAt field, so updatedAt is the proxy for "cancelled in the last 7 days".
    // staleOpen: bookings still open more than 24 hours after their time (they look stuck).
    load: async () => {
      const now = Date.now();
      const weekAgo = new Date(now - 7 * DAY);
      const count = (filter) => Booking.countDocuments(filter);
      const [pendingProvider, pendingPayment, confirmed, upcoming, travelling, arrived, inProgress, completedLast7Days, cancelledLast7Days, staleOpen] = await Promise.all([
        count({ status: 'pending_provider' }),
        count({ status: 'pending_payment' }),
        count({ status: 'confirmed' }),
        count({ status: 'upcoming' }),
        count({ status: 'provider_on_the_way' }),
        count({ status: 'arrived' }),
        count({ status: 'in_progress' }),
        count({ status: trusted({ $in: ['completed', 'rated'] }), completedAt: trusted({ $gte: weekAgo }) }),
        count({ status: trusted({ $in: ['cancelled', 'provider_rejected'] }), updatedAt: trusted({ $gte: weekAgo }) }),
        count({ status: trusted({ $in: ['confirmed', 'upcoming', 'provider_on_the_way', 'arrived', 'in_progress'] }), scheduledAt: trusted({ $lt: new Date(now - DAY) }) }),
      ]);
      return {
        open: { pending_provider: pendingProvider, pending_payment: pendingPayment, confirmed, upcoming, provider_on_the_way: travelling, arrived, in_progress: inProgress },
        completedLast7Days,
        cancelledLast7Days,
        staleOpen,
      };
    },
  },
  // New domain sections go here, before staff and operations (those two stay last)
  {
    key: 'staff',
    allowed: (staff) => ['owner', 'super-admin'].includes(staff.role),
    load: async () => {
      // includeInactive, like the staff list: deactivated staff count in total and byRole; active counts the rest
      const all = { includeInactive: true };
      const [total, active, byRoleRows] = await Promise.all([
        Staff.countDocuments({}).setOptions(all),
        Staff.countDocuments({ active: trusted({ $ne: false }) }).setOptions(all),
        Staff.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }]),
      ]);
      const byRole = { owner: 0, 'super-admin': 0, admin: 0 };
      byRoleRows.forEach((row) => {
        byRole[row._id] = row.n;
      });
      return { total, active, byRole };
    },
  },
  {
    key: 'operations',
    allowed: () => true,
    // The owner sees every action; anyone else sees only their own. Never meta, ip or user agent.
    load: async (staff) => {
      const filter = staff.role === 'owner' ? {} : { actor: staff._id };
      const logs = await AuditLog.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(10)
        .select('action targetModel target actor createdAt')
        .populate({ path: 'actor', select: 'name role', options: { includeInactive: true } })
        .lean();
      return {
        latest: logs.map((log) => ({
          action: log.action,
          targetModel: log.targetModel || (log.target ? 'Staff' : null),
          target: log.target || null,
          createdAt: log.createdAt,
          actor: log.actor ? { name: log.actor.name, role: log.actor.role } : null,
        })),
      };
    },
  },
];

// Every section this staff may see, loaded in parallel
exports.build = async (staff) => {
  const visible = SECTIONS.filter((section) => section.allowed(staff));
  const results = await Promise.allSettled(visible.map((section) => section.load(staff)));

  const sections = {};
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') sections[visible[i].key] = result.value;
    else {
      console.error(`DASHBOARD SECTION FAILED: ${visible[i].key}`, result.reason?.message);
      sections[visible[i].key] = { unavailable: true };
    }
  });
  return { generatedAt: new Date(), sections };
};
