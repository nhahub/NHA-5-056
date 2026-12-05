// The readiness rule of a service access (Step 14B): every reason it cannot be approved yet, all at once.
// A pure function (no database): serviceAccessService.js loads the data and calls it. No blockers = readyToApprove.
// The rating eligibility rule is NOT checked here: the Client API checks it when the provider asks, never afterwards.

// access: { status }; catalog: { isActive, professionIds, requiresPracticalExam }; provider: { isApproved,
// professionId }; exams: the exams of THIS access only
exports.getBlockers = ({ catalog, provider, exams }) => {
  const blockers = [];
  if (!catalog || !catalog.isActive) blockers.push('catalog_inactive');
  if (!provider || !provider.isApproved) blockers.push('provider_not_approved');
  const professions = (catalog?.professionIds || []).map(String);
  if (!provider || !professions.includes(String(provider.professionId))) blockers.push('profession_mismatch');
  const passed = exams.some((exam) => exam.status === 'completed' && exam.result === 'passed');
  if (catalog?.requiresPracticalExam !== false && !passed) blockers.push('exam_not_passed');
  if (exams.some((exam) => exam.status === 'scheduled')) blockers.push('assessment_open');
  return blockers;
};
