/** Status values exactly as the Client API stores them. */

export const APPLICATION_STATUS = Object.freeze({
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under_review',
  INTERVIEW: 'interview_required',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

/** Sent and waiting for the admin. */
export const PENDING_APPLICATION = new Set(['submitted', 'under_review', 'interview_required']);

export const DOCUMENT_STATUS = Object.freeze({
  MISSING: 'missing',
  PENDING: 'pending_review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

export const PUBLICATION = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  HIDDEN: 'hidden',
  ARCHIVED: 'archived',
});

export const MODERATION = Object.freeze({
  PENDING: 'pending_review',
  UNDER_REVIEW: 'under_review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended',
});

export const REQUEST_STATUS = Object.freeze({
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  CONFIRMED: 'confirmed',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
});

/** Accepted visits that haven't started yet. */
export const UPCOMING_STATUSES = new Set(['accepted', 'confirmed', 'upcoming', 'provider_on_the_way', 'arrived']);
/** Everything the provider still has to show up for or finish. */
export const ACTIVE_VISIT_STATUSES = new Set(['accepted', 'confirmed', 'upcoming', 'provider_on_the_way', 'arrived', 'in_progress']);

/** Badge tone per status: neutral | brand | info | success | warning | error */
export const STATUS_TONE = Object.freeze({
  application: {
    draft: 'neutral',
    submitted: 'info',
    under_review: 'info',
    interview_required: 'warning',
    approved: 'success',
    rejected: 'error',
  },
  document: { missing: 'neutral', pending_review: 'info', approved: 'success', rejected: 'error' },
  publication: { draft: 'neutral', published: 'brand', hidden: 'neutral', archived: 'neutral' },
  moderation: {
    pending_review: 'info',
    under_review: 'info',
    approved: 'success',
    rejected: 'error',
    suspended: 'warning',
  },
  request: {
    pending: 'brand',
    accepted: 'success',
    confirmed: 'success',
    pending_provider: 'brand',
    provider_rejected: 'neutral',
    provider_on_the_way: 'info',
    arrived: 'info',
    in_progress: 'info',
    completed: 'neutral',
    rejected: 'neutral',
    cancelled: 'neutral',
    expired: 'neutral',
  },
});
