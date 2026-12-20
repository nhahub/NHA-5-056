import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithAuth } from '@/test/utils';
import { setAdminLocale } from '@/features/services/i18n';
import { ProviderApplicationDetail } from './ProviderApplicationDetail';
import type { ProviderApplication, ProviderApplicationDetailResponse } from '../types';

const mockApprove = vi.fn(() => ({ unwrap: () => Promise.resolve({}) }));
let mockDetail: ProviderApplicationDetailResponse | undefined;

vi.mock('../hooks/useProviders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useProviders')>();
  return {
    ...actual,
    useProviderApplication: () => ({
      data: mockDetail,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useProviderApplicationActions: () => ({
      startReview: vi.fn(),
      requireInterview: vi.fn(),
      approve: mockApprove,
      reject: vi.fn(),
      approveDocument: vi.fn(),
      rejectDocument: vi.fn(),
      setAccount: vi.fn(),
      isLoading: false,
    }),
    useProviderAssessments: () => ({
      scheduleInterview: vi.fn(),
      updateInterview: vi.fn(),
      rescheduleInterview: vi.fn(),
      isLoading: false,
    }),
    useDocumentDownloadUrl: () => ({
      requestDownloadUrl: vi.fn(),
      isFetchingDownloadUrl: false,
    }),
  };
});

const BASE_APP: ProviderApplication = {
  id: '507f1f77bcf86cd799439099',
  providerId: {
    id: '507f1f77bcf86cd799439088',
    fullName: 'Nadia Hassan',
    userId: { id: 'u-1', email: 'nadia@example.com', phone: '+201012345678' },
  },
  professionId: 'prof-nurse',
  status: 'interview_required',
  createdAt: '2026-12-01T10:00:00.000Z',
};

const OWNER_STATE = {
  auth: {
    user: {
      id: 'staff-1',
      name: 'Admin',
      email: 'admin@tabibigo.com',
      role: 'owner' as const,
      permissions: ['providers'],
      status: 'active' as const,
      createdAt: '',
      updatedAt: '',
      mfaEnabled: true,
    },
  },
};

afterEach(() => {
  setAdminLocale('en');
  vi.clearAllMocks();
});

describe('ProviderApplicationDetail verification & approval decoupling', () => {
  it('excludes Skills check, recognizes passed interview, and enables Approve Application with zero blockers', async () => {
    const user = userEvent.setup();
    mockDetail = {
      application: BASE_APP,
      provider: null,
      profession: {
        id: 'prof-nurse',
        code: 'NURSE',
        nameAr: 'تمريض',
        nameEn: 'Home Nursing',
        verification: { interviewRequired: true },
      },
      requiredDocuments: [
        { documentType: 'national_id', label: 'البطاقة', labelEn: 'National ID', state: 'approved' },
        { documentType: 'license', label: 'الترخيص', labelEn: 'Practice License', state: 'approved' },
        { documentType: 'experience', label: 'الخبرة', labelEn: 'Experience Certificate', state: 'approved' },
      ],
      verification: {
        identity: 'verified',
        license: 'verified',
        experience: 'verified',
        interview: 'verified',
      },
      interviewRequired: true,
      interviewPassed: true,
      blockers: [],
      documents: [],
      interviews: [
        {
          id: 'int-1',
          interviewType: 'online',
          scheduledAt: '2026-12-02T12:00:00.000Z',
          status: 'completed',
          result: 'passed',
          createdAt: '2026-12-01T12:00:00.000Z',
        },
      ],
      practicalExams: [],
    };

    renderWithAuth(
      <MemoryRouter>
        <ProviderApplicationDetail application={BASE_APP} />
      </MemoryRouter>,
      OWNER_STATE,
    );

    expect(screen.queryByText(/^Skills$/i)).not.toBeInTheDocument();
    expect(screen.getByText('Identity')).toBeInTheDocument();
    expect(screen.getByText('License')).toBeInTheDocument();
    expect(screen.getByText('Experience')).toBeInTheDocument();
    expect(screen.getAllByText('Interview').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('4/4 verified')).toBeInTheDocument();
    expect(screen.getAllByText('Interview Passed').length).toBeGreaterThanOrEqual(1);

    const approveBtn = screen.getByRole('button', { name: /Approve Application/i });
    expect(approveBtn).toBeEnabled();
    await user.click(approveBtn);
    expect(mockApprove).toHaveBeenCalledWith(BASE_APP.id);

    act(() => {
      setAdminLocale('ar');
    });
    expect(screen.getByText('4/4 تم التحقق منها')).toBeInTheDocument();
    expect(screen.getAllByText('تم اجتياز المقابلة').length).toBeGreaterThanOrEqual(1);
  });

  it('shows 3/3 checks when interview is not required and translates blockers into readable AR/EN messages', () => {
    mockDetail = {
      application: { ...BASE_APP, status: 'under_review' },
      provider: null,
      profession: {
        id: 'prof-no-int',
        code: 'OTHER',
        nameAr: 'رعاية',
        nameEn: 'Care',
        verification: { interviewRequired: false },
      },
      requiredDocuments: [
        { documentType: 'license', label: 'الترخيص المهني', labelEn: 'Practice License', state: 'pending' },
      ],
      verification: {
        identity: 'verified',
        license: 'pending',
        experience: 'verified',
        interview: 'not_required',
      },
      interviewRequired: false,
      interviewPassed: false,
      blockers: ['document_pending:license'],
      documents: [],
      interviews: [],
      practicalExams: [],
    };

    renderWithAuth(
      <MemoryRouter>
        <ProviderApplicationDetail application={{ ...BASE_APP, status: 'under_review' }} />
      </MemoryRouter>,
      OWNER_STATE,
    );

    expect(screen.getByText('2/3 verified')).toBeInTheDocument();
    expect(screen.queryByText('document_pending:license')).not.toBeInTheDocument();
    expect(screen.getByText('Document is still awaiting review decision: Practice License')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Approve Application/i })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Require Interview/i })).not.toBeInTheDocument();

    act(() => {
      setAdminLocale('ar');
    });
    expect(screen.getByText('مستند ما زال بانتظار قرار المراجعة: الترخيص المهني')).toBeInTheDocument();
  });

  it('keeps outcome and reschedule actions available after attendance confirmation without prematurely approving', async () => {
    const user = userEvent.setup();
    mockDetail = {
      application: BASE_APP,
      provider: null,
      profession: { id: 'prof-nurse', code: 'NURSE', nameEn: 'Nurse', nameAr: 'تمريض', verification: { interviewRequired: true } },
      requiredDocuments: [],
      verification: { identity: 'verified', license: 'verified', experience: 'verified', interview: 'pending' },
      interviewRequired: true,
      interviewPassed: false,
      blockers: ['interview_not_passed'],
      documents: [],
      interviews: [{ id: 'confirmed-interview', interviewType: 'online', status: 'confirmed', result: 'pending', scheduledAt: '2026-12-02T12:00:00.000Z', createdAt: '2026-12-01T12:00:00.000Z' }],
      practicalExams: [],
    };
    renderWithAuth(<MemoryRouter><ProviderApplicationDetail application={BASE_APP} /></MemoryRouter>, OWNER_STATE);
    expect(screen.getByRole('button', { name: /Approve Application/i })).toBeDisabled();
    await user.click(screen.getByRole('tab', { name: /Interviews/i }));
    expect(screen.getByRole('button', { name: /Record Outcome/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /^Reschedule$/i })).toBeEnabled();
  });

});
