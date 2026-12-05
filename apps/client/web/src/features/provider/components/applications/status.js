/** Status → tone for the StatusBadge, shared by the service and application cards. */
const TONES = {
  draft: 'neutral',
  new: 'info',
  submitted: 'info',
  under_review: 'info',
  action_required: 'warning',
  resubmitted_pending_review: 'brand',
  requirements_incomplete: 'warning',
  assessment_pending: 'info',
  assessment_scheduled: 'brand',
  assessment_in_progress: 'brand',
  passed: 'success',
  failed: 'error',
  approved: 'success',
  rejected: 'error',
  revoked: 'error',
};

export function applicationStatusTone(status) {
  return TONES[status] ?? 'neutral';
}

/** Open = still being reviewed or assessed; everything else is a final decision. */
const CLOSED = new Set(['approved', 'rejected', 'revoked', 'failed']);

export function isOpenApplication(status) {
  return !CLOSED.has(status);
}
