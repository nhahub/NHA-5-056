// READ-ONLY reads of the two Admin-owned assessment collections (interviews, practicalexams) for the
// authenticated provider. SCHEMA.md 4.8/4.9: the Admin API is the only writer of these documents, so
// nothing in this file inserts, updates or deletes - a provider can only see their own scheduled
// interview / practical exam and the examiner's status and result.
//
// Both models deliberately omit the staff-only fields (notes, reviewedBy), so even a read here cannot
// leak them. Admin write permissions are untouched: no write path exists on the Client side.

const ProviderProfile = require("../models/ProviderProfile");
const ProviderApplication = require("../models/ProviderApplication");
const Interview = require("../models/Interview");
const PracticalExam = require("../models/PracticalExam");

// The Client stores one application per provider (SCHEMA.md 4.6), so the provider's own application is
// the only thing that can be used to scope the reads below.
const findMyApplication = async (userId) => {
  const provider = await ProviderProfile.findOne({ userId }).select("_id");
  if (!provider) {
    const error = new Error("Provider profile not found.");
    error.statusCode = 404;
    throw error;
  }

  const application = await ProviderApplication.findOne({ providerId: provider._id }).select("_id status");
  return { provider, application };
};

/**
 * Read-only: the interviews of the authenticated provider's own application.
 * Returns [] while no application exists or none was scheduled yet.
 */
const getMyInterviews = async (userId) => {
  const { application } = await findMyApplication(userId);
  if (!application) return [];

  return Interview.find({ applicationId: application._id }).sort({ scheduledAt: 1, createdAt: 1 });
};

/**
 * Read-only: the practical exams of the authenticated provider's own application.
 * Returns [] while no application exists or none was scheduled yet.
 */
const getMyPracticalExams = async (userId) => {
  const { application } = await findMyApplication(userId);
  if (!application) return [];

  return PracticalExam.find({ applicationId: application._id, serviceAccessId: null }).sort({ scheduledAt: 1, createdAt: 1 });
};

/**
 * Read-only: both assessment kinds plus the application status, in one call.
 */
const getMyAssessments = async (userId) => {
  const { application } = await findMyApplication(userId);
  if (!application) {
    return { applicationStatus: null, interviews: [], practicalExams: [] };
  }

  const [interviews, practicalExams] = await Promise.all([
    Interview.find({ applicationId: application._id }).sort({ scheduledAt: 1, createdAt: 1 }),
    PracticalExam.find({ applicationId: application._id, serviceAccessId: null }).sort({ scheduledAt: 1, createdAt: 1 })
  ]);

  return { applicationStatus: application.status, interviews, practicalExams };
};

module.exports = {
  getMyInterviews,
  getMyPracticalExams,
  getMyAssessments
};
