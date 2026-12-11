import { PROVIDER_ROUTES, setupStepRoute } from '../constants/routes';
import { APPLICATION_STATUS, PENDING_APPLICATION } from '../constants/statuses';

/**
 * Where the provider stands, as one value the banner and the empty states can switch on.
 * start → incomplete → ready → in_review / interview / interview_passed → (rejected | needs_action) → add_service / service_in_progress → live
 */
export function deriveAccountState({
  profile,
  progress,
  application,
  publishedServices = 0,
  inProgressServices = 0,
  interviewPassed = false,
}) {
  if (!profile) {
    return { state: 'start', tone: 'brand', href: setupStepRoute('profile') };
  }
  if (profile.isApproved) {
    if (publishedServices > 0) {
      return { state: 'live', tone: 'success', href: null };
    }
    if (inProgressServices > 0) {
      return { state: 'service_in_progress', tone: 'info', href: PROVIDER_ROUTES.applications };
    }
    return { state: 'add_service', tone: 'brand', href: PROVIDER_ROUTES.newService };
  }
  if (application?.status === APPLICATION_STATUS.REJECTED) {
    return {
      state: 'rejected',
      tone: 'error',
      href: setupStepRoute(progress.nextStep ?? 'submit'),
      reason: application.decisionReason,
    };
  }
  if (PENDING_APPLICATION.has(application?.status)) {
    if (progress.rejectedDocs > 0) return { state: 'needs_action', tone: 'warning', href: setupStepRoute('documents') };
    if (application.status === APPLICATION_STATUS.INTERVIEW) {
      return interviewPassed
        ? { state: 'interview_passed', tone: 'info', href: PROVIDER_ROUTES.setup }
        : { state: 'interview', tone: 'warning', href: PROVIDER_ROUTES.setup };
    }
    return { state: 'in_review', tone: 'info', href: PROVIDER_ROUTES.setup };
  }
  if (progress.rejectedDocs > 0) return { state: 'needs_action', tone: 'warning', href: setupStepRoute('documents') };
  if (progress.canSubmit) return { state: 'ready', tone: 'brand', href: setupStepRoute('submit') };
  return { state: 'incomplete', tone: 'brand', href: setupStepRoute(progress.nextStep ?? 'profile') };
}

/** Requests can arrive only once the account is verified and at least one service is published. */
export function canReceiveRequests(accountState) {
  return accountState?.state === 'live';
}
