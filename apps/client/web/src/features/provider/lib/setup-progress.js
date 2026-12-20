import { invalidDocumentExpiry } from './registration-documents.mjs';
import { BIO_MIN_LENGTH, SETUP_STEPS } from '../constants/setup-steps';
import { APPLICATION_STATUS, DOCUMENT_STATUS, PENDING_APPLICATION } from '../constants/statuses';

export function isProfileComplete(profile) {
  return Boolean(profile?.fullName && profile?.profession?.id && (profile?.bio?.trim().length ?? 0) >= BIO_MIN_LENGTH);
}

/**
 * Pure: works on the server and the client.
 * Returns the completion percent, each step's status (done | partial | todo | action),
 * the next step to send the provider to, and whether the application can be sent.
 */
export function computeSetupProgress({ profile, requirements = [], application }) {
  const required = requirements.filter((item) => item.required && item.scope !== 'service');
  const accepted = required.filter(
    (item) => (item.status === DOCUMENT_STATUS.PENDING || item.status === DOCUMENT_STATUS.APPROVED) && !invalidDocumentExpiry(item),
  ).length;
  const rejectedDocs = required.filter((item) => item.status === DOCUMENT_STATUS.REJECTED || invalidDocumentExpiry(item)).length;
  const sent = Boolean(
    application && (PENDING_APPLICATION.has(application.status) || application.status === APPLICATION_STATUS.APPROVED),
  );

  const ratios = {
    profile: isProfileComplete(profile) ? 1 : profile ? 0.4 : 0,
    areas: profile?.serviceArea?.length ? 1 : 0,
    schedule: profile?.availability?.length ? 1 : 0,
    documents: !profile ? 0 : required.length ? accepted / required.length : 1,
    submit: sent ? 1 : 0,
  };

  const steps = SETUP_STEPS.map(({ key }) => {
    const ratio = ratios[key];
    let status = ratio >= 1 ? 'done' : ratio > 0 ? 'partial' : 'todo';
    if (key === 'documents' && rejectedDocs > 0) status = 'action';
    return { key, ratio, status };
  });

  const percent = Math.round(SETUP_STEPS.reduce((sum, { key, weight }) => sum + weight * ratios[key], 0));
  const canSubmit = steps.slice(0, -1).every((step) => step.status === 'done') && !sent;
  const nextStep = steps.find((step) => step.status !== 'done')?.key ?? null;

  return { percent, steps, nextStep, canSubmit, rejectedDocs, sent };
}
