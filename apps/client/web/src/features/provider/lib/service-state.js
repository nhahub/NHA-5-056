import { MODERATION, PUBLICATION } from '../constants/statuses';

/**
 * One status a provider can read at a glance, from the two the API keeps
 * (publicationStatus is the provider's choice, moderationStatus is the admin's).
 */
export function serviceState(service) {
  const { moderationStatus: moderation, publicationStatus: publication } = service;
  if (publication === PUBLICATION.ARCHIVED) return { key: 'archived', tone: 'neutral' };
  if (moderation === MODERATION.REJECTED) return { key: 'rejected', tone: 'error', reason: service.rejectionReason };
  if (moderation === MODERATION.SUSPENDED) return { key: 'suspended', tone: 'warning', reason: service.suspensionReason };
  if (moderation === MODERATION.PENDING || moderation === MODERATION.UNDER_REVIEW) return { key: 'inReview', tone: 'info' };
  if (publication === PUBLICATION.PUBLISHED) return { key: 'live', tone: 'success' };
  if (publication === PUBLICATION.HIDDEN) return { key: 'hidden', tone: 'neutral' };
  return { key: 'draft', tone: 'neutral' };
}

/** Editing these sends an approved service back to review (backend rule). */
export const MATERIAL_FIELDS = Object.freeze(['title', 'description', 'durationMinutes', 'serviceAreas', 'categoryId']);
