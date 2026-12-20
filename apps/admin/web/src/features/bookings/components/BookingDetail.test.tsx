import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { setAdminLocale } from '@/features/services/i18n';
import type { BookingDetail } from '../types';

const acknowledge = vi.fn();
let permissions = new Set<string>(['bookings', 'booking_completion_review']);

vi.mock('@/hooks/useAccess', () => ({
  useAccess: () => ({ hasPermission: (permission: string) => permissions.has(permission) }),
}));

vi.mock('../api/endpoints', () => ({
  useOverrideVisitStartMutation: () => [vi.fn(), { isLoading: false }],
  useResolveVisitDisputeMutation: () => [vi.fn(), { isLoading: false }],
  useAcknowledgeVisitReviewMutation: () => [(args: unknown) => ({ unwrap: () => acknowledge(args) }), { isLoading: false }],
}));

const { BookingDetailDialog } = await import('./BookingDetail');

const booking = (overrides: Partial<BookingDetail> = {}): BookingDetail => ({
  id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  status: 'completed',
  source: 'request',
  scheduledAt: '2026-12-17T10:00:00.000Z',
  durationMinutes: 60,
  price: 400,
  paymentStatus: 'paid_cash',
  createdAt: '2026-12-16T10:00:00.000Z',
  completedAt: '2026-12-17T10:08:00.000Z',
  completionMethod: 'provider_end_visit',
  visitStartedAt: '2026-12-17T10:00:00.000Z',
  visitEndedAt: '2026-12-17T10:08:00.000Z',
  actualVisitDurationSeconds: 480,
  visitDurationReviewRequired: true,
  visitDurationReviewReason: 'under_10_minutes',
  visitReviewFlags: ['under_10_minutes'],
  visitReviewedAt: null,
  cancelledBy: null,
  patient: { id: 'p', fullName: 'Patient', phoneMasked: null },
  provider: { id: 'v', fullName: 'Provider', phoneMasked: null },
  catalog: null,
  commissionEntry: null,
  deliveryMode: 'home_visit',
  paymentMethod: 'cash',
  cancelReason: null,
  rejectionReason: null,
  proposedScheduledAt: null,
  proposalExpiresAt: null,
  reminderOneSentAt: null,
  reminderTwoSentAt: null,
  serviceId: null,
  requestId: null,
  offerId: null,
  service: null,
  visitVerificationHistory: [
    { action: 'start', method: 'qr', verifiedAt: '2026-12-17T10:00:00.000Z', actorRole: 'provider', actorUserId: null, reason: null },
    { action: 'visit_completed', method: 'provider_end_visit', verifiedAt: '2026-12-17T10:08:00.000Z', actorRole: 'provider', actorUserId: null, reason: null },
  ],
  completionRequest: null,
  visitReview: null,
  visitDispute: null,
  ...overrides,
});

beforeEach(() => {
  acknowledge.mockReset();
  acknowledge.mockResolvedValue({});
  permissions = new Set(['bookings', 'booking_completion_review']);
});
afterEach(() => { cleanup(); setAdminLocale('en'); });

describe('visit review in the booking detail', () => {
  it('names why the visit is flagged and lets a reviewer close it with a note', async () => {
    render(<BookingDetailDialog booking={booking()} onClose={() => {}} />);
    expect(screen.getByText('This visit is waiting for a review. Completion was not blocked.')).toBeInTheDocument();
    expect(screen.getByText('Lasted less than 10 minutes')).toBeInTheDocument();

    const button = screen.getByRole('button', { name: 'Mark as reviewed' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Review note (10–1000 characters)'), { target: { value: '  Called the patient, it was a quick injection.  ' } });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(acknowledge).toHaveBeenCalledWith({ id: 'aaaaaaaaaaaaaaaaaaaaaaaa', note: 'Called the patient, it was a quick injection.' }));
  });

  it('shows a closed review with its note, and no form, also without the permission', () => {
    render(<BookingDetailDialog booking={booking({
      visitReviewedAt: '2026-12-17T12:00:00.000Z',
      visitReview: { reviewedAt: '2026-12-17T12:00:00.000Z', reviewedBy: null, note: 'Checked with both sides.' },
    })} onClose={() => {}} />);
    expect(screen.getByText('Visit review completed')).toBeInTheDocument();
    expect(screen.getByText(/Checked with both sides\./)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as reviewed' })).not.toBeInTheDocument();

    cleanup();
    permissions = new Set(['bookings']);
    render(<BookingDetailDialog booking={booking({ visitReviewFlags: ['auto_closed', 'started_off_schedule'], completionMethod: 'system_auto_close' })} onClose={() => {}} />);
    expect(screen.getByText('Closed automatically after staying open too long')).toBeInTheDocument();
    expect(screen.getByText('Started more than 2 hours from the booked time')).toBeInTheDocument();
    expect(screen.getByText('Safety close after a long open visit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark as reviewed' })).not.toBeInTheDocument();
  });

  it('speaks Arabic', () => {
    setAdminLocale('ar');
    render(<BookingDetailDialog booking={booking()} onClose={() => {}} />);
    expect(screen.getByText('مدتها أقل من 10 دقائق')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تمت المراجعة' })).toBeInTheDocument();
  });
});
