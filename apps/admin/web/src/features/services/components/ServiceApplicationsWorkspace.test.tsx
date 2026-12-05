/**
 * src/features/services/components/ServiceApplicationsWorkspace.test.tsx
 * ------------------------------------------------------------------
 * Phase 3.9 — Frontend tests for V3 Service Applications Table,
 * Review Workspace (internal vs provider notes, docs, practical assessment),
 * Arabic/English localization & RTL switching, and Provider Onboarding separation.
 */

import { describe, expect, it, vi, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithAuth } from '@/test/utils';
import { setAdminLocale } from '../i18n';
import { ServiceApplicationsTable } from './ServiceApplicationsTable';
import { ServiceApplicationDetail } from './ServiceApplicationDetail';
import { OnlineExamsPanel } from './OnlineExamsPanel';
import { ExamAttemptsPanel } from './ExamAttemptsPanel';
import { ProviderApplicationDetail } from '@/features/providers/components/ProviderApplicationDetail';
import type { ServiceApplicationDetail as ServiceAppDetailType, ServiceApplicationListItem } from '../types';
import type { ProviderApplication } from '@/features/providers/types';

vi.mock('@/features/professions/hooks/useProfessions', () => ({
  useProfessions: () => ({
    professions: [{ id: 'prof-1', code: 'NURSE', nameEn: 'Nurse', nameAr: 'تمريض' }],
  }),
}));

vi.mock('../hooks/useServices', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useServices')>();
  return {
    ...actual,
    useCatalogList: () => ({ items: [{ id: 'cat-svc-1', code: 'wound-care', nameEn: 'Wound Dressing', nameAr: 'غيار على الجروح' }] }),
    useServiceCategories: () => ({ categories: [{ id: 'cat-1', code: 'NURSING', nameEn: 'Home Nursing', nameAr: 'تمريض منزلي' }] }),
    useOnlineExams: () => ({
      exams: [
        {
          id: 'ex-1',
          code: 'EXAM-ABC123',
          title: 'Wound Care Exam',
          titleEn: 'Wound Care Exam',
          titleAr: 'امتحان العناية بالجروح',
          catalogId: 'cat-svc-1',
          catalog: { id: 'cat-svc-1', code: 'wound-care', nameEn: 'Wound Dressing', nameAr: 'غيار على الجروح' },
          categoryId: 'cat-1',
          category: { id: 'cat-1', code: 'NURSING', nameEn: 'Home Nursing', nameAr: 'تمريض منزلي' },
          durationMinutes: 30,
          passingScore: 70,
          questionsCount: 5,
          totalPoints: 100,
          attemptsCount: 2,
          pendingGradingCount: 1,
          assignedCount: 1,
          status: 'published',
          updatedAt: '2026-12-02T10:00:00.000Z',
        },
      ],
      summary: {
        totalExams: 3,
        publishedExams: 2,
        draftExams: 1,
        archivedExams: 0,
        assignedExams: 1,
        totalAttempts: 4,
        awaitingGrading: 1,
      },
      total: 1,
      currentPage: 1,
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
    }),
    useOnlineExamActions: () => ({ isLoading: false, createExam: vi.fn(), updateExam: vi.fn(), publishExam: vi.fn(), archiveExam: vi.fn() }),
    useQuestionBank: () => ({ questions: [], total: 0, currentPage: 1, isLoading: false, refetch: vi.fn() }),
    useQuestionBankActions: () => ({ isLoading: false, createQuestion: vi.fn(), updateQuestion: vi.fn(), archiveQuestion: vi.fn() }),
    useExamAttemptsList: () => ({
      attempts: [
        {
          id: 'att-1',
          examId: 'ex-1',
          serviceAccessId: 'app-svc-1',
          applicationStatus: 'failed',
          attemptNumber: 1,
          status: 'submitted',
          isExpired: false,
          resultsReleased: true,
          startedAt: '2026-12-02T10:00:00.000Z',
          expiresAt: '2026-12-02T10:30:00.000Z',
          submittedAt: '2026-12-02T10:20:00.000Z',
          gradedAt: null,
          autoPoints: 40,
          manualPoints: null,
          totalPoints: null,
          scorePercent: null,
          passed: null,
          needsGrading: true,
          exam: { id: 'ex-1', code: 'EXAM-ABC123', title: 'Wound Care Exam', passingScore: 70 },
          provider: { id: 'prov-1', fullName: 'Sara Ahmed', photoUrl: null },
          service: { id: 'cat-svc-1', code: 'wound-care', nameEn: 'Wound Dressing', nameAr: 'غيار على الجروح' },
        },
      ],
      summary: { totalAttempts: 4, awaitingGrading: 1, pendingRelease: 1, graded: 2, passed: 1, failed: 1, inProgress: 0, expired: 0 },
      total: 1,
      currentPage: 1,
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
    }),
    useExamAttemptActions: () => ({ isLoading: false, gradeAttempt: vi.fn(), releaseAttempt: vi.fn() }),
    useServiceApplicationActions: () => ({
      isLoading: false,
      isFetchingDocUrl: false,
      requestDocumentDownloadUrl: vi.fn(),
      approveDocument: vi.fn(),
      rejectDocument: vi.fn(),
      addInternalNote: vi.fn(),
      startReview: vi.fn(),
      approveRequirements: vi.fn(),
      requestInfo: vi.fn(),
      setAssessment: vi.fn(),
      schedulePractical: vi.fn(),
      updatePractical: vi.fn(),
      startPractical: vi.fn(),
      recordPracticalResult: vi.fn(),
      cancelPractical: vi.fn(),
      reviewReschedule: vi.fn(),
      assignOnlineExam: vi.fn(),
      allowRetake: vi.fn(),
      approveApplication: vi.fn(),
      rejectApplication: vi.fn(),
      revokeApplication: vi.fn(),
    }),
  };
});

vi.mock('@/features/providers/hooks/useProviders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/providers/hooks/useProviders')>();
  return {
    ...actual,
    useProviderApplication: () => ({ data: undefined, isLoading: false }),
    useProviderApplicationActions: () => ({
      startReview: vi.fn(),
      requireInterview: vi.fn(),
      approve: vi.fn(),
      reject: vi.fn(),
      approveDocument: vi.fn(),
      rejectDocument: vi.fn(),
      isLoading: false,
    }),
    useProviderAssessments: () => ({
      scheduleInterview: vi.fn(),
      updateInterview: vi.fn(),
      rescheduleInterview: vi.fn(),
      isLoading: false,
    }),
    useDocumentDownloadUrl: () => ({ requestDownloadUrl: vi.fn(), isFetchingDownloadUrl: false }),
  };
});

const SAMPLE_LIST_ITEM: ServiceApplicationListItem = {
  id: '690000000000000000000001',
  status: 'submitted',
  requestedAt: '2026-12-02T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
  reviewedAt: null,
  provider: {
    id: 'prov-1',
    fullName: 'Sara Ahmed',
    photoUrl: null,
    isApproved: true,
    yearsOfExperience: 5,
    profession: { id: 'prof-1', code: 'NURSE', nameAr: 'تمريض', nameEn: 'Nurse' },
  },
  service: { id: 'cat-svc-1', code: 'wound-care', nameAr: 'غيار على الجروح', nameEn: 'Wound Dressing' },
  category: { id: 'cat-1', code: 'NURSING', nameAr: 'تمريض منزلي', nameEn: 'Home Nursing' },
  documentsSummary: { total: 1, approved: 0, pending: 1, rejected: 0, missing: 0 },
  requirementsStatus: 'pending',
  assessment: { type: 'practical', overridden: false, status: 'pending', result: 'pending', scorePercent: null, scheduledAt: null },
  finalApproval: 'pending',
};

const SAMPLE_DETAIL: ServiceAppDetailType = {
  application: {
    id: '690000000000000000000001',
    status: 'under_review',
    rawStatus: 'under_review',
    requestedAt: '2026-12-02T10:00:00.000Z',
    providerNote: 'Certified wound nurse',
    requirementsStatus: 'pending',
    requirementsNote: null,
    infoRequest: { message: 'Please confirm BLS validity', requestedAt: '2026-12-02T11:00:00.000Z', requestedBy: 'staff-1', response: null },
    internalNotes: [
      { id: 'n-1', note: 'Staff-only audit check passed', createdAt: '2026-12-02T12:00:00.000Z', createdBy: { id: 'staff-1', name: 'Owner', email: 'o@t.com', role: 'owner' } },
    ],
    assessment: { type: 'practical', catalogType: 'practical', overridden: false, status: 'pending', result: 'pending', scorePercent: null, retakeCount: 0 },
    reviewedAt: null,
    reviewedBy: null,
    approvedAt: null,
    rejectionReason: null,
    revokedAt: null,
    revokedBy: null,
    revocationReason: null,
    history: [{ status: 'submitted', at: '2026-12-02T10:00:00.000Z', actor: 'provider', note: 'Initial apply' }],
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T12:00:00.000Z',
  },
  provider: {
    id: 'prov-1',
    fullName: 'Sara Ahmed',
    photoUrl: null,
    bio: 'ICU & Home Care Nurse',
    yearsOfExperience: 5,
    education: ['B.Sc. Nursing'],
    certifications: ['BLS'],
    serviceArea: { governorates: ['cairo'], radiusKm: 15 },
    ratingAvg: 4.8,
    ratingCount: 12,
    isApproved: true,
    generalApplication: { id: 'gen-1', status: 'approved' },
    profession: { id: 'prof-1', code: 'NURSE', nameAr: 'تمريض', nameEn: 'Nurse' },
    approvedServices: [{ id: 'svc-0', code: 'iv-drip', nameAr: 'محاليل وريدية', nameEn: 'IV Therapy', approvedAt: '2026-11-01T10:00:00.000Z' }],
  },
  service: {
    id: 'cat-svc-1',
    code: 'wound-care',
    nameAr: 'غيار على الجروح',
    nameEn: 'Wound Dressing',
    category: { id: 'cat-1', code: 'NURSING', nameAr: 'تمريض منزلي', nameEn: 'Home Nursing' },
    coverage: { governorates: ['cairo', 'giza'] },
    pricing: { minPrice: 250, unit: 'visit', estimatedDurationMinutes: 45, deliveryType: 'home_visit' },
    status: 'published',
    requirementsDetail: { experienceYears: 2, qualifications: ['B.Sc. Nursing'], skills: ['Sterile dressing'], certificates: ['BLS'] },
    requirements: [],
    practicalChecklist: ['Hand hygiene', 'Sterile field setup'],
    assessment: { required: true, defaultType: 'practical' },
  },
  requirementChecks: [
    { key: 'general_verification', met: true },
    { key: 'provider_type', met: true },
    { key: 'experience', required: 2, actual: 5, met: true },
  ],
  serviceDocuments: [
    { key: 'wound_cert', nameAr: 'شهادة العناية بالجروح', nameEn: 'Wound Care Certificate', required: true, state: 'pending', documentIds: ['doc-1'] },
  ],
  documents: [
    { id: 'doc-1', documentType: 'wound_cert', requirementKey: 'wound_cert', label: 'Wound Care Certificate', fileName: 'wound.pdf', status: 'pending', rejectionReason: null, expiresAt: null, reviewedAt: null, reviewedBy: null, applicationId: 'gen-1', createdAt: '2026-12-01T10:00:00.000Z' },
  ],
  practicalExams: [],
  onlineExam: null,
  attempts: [],
  blockers: ['document_not_approved:wound_cert', 'requirements_not_met', 'assessment_not_passed'],
  readyToApprove: false,
  actions: ['approve_requirements', 'request_info', 'set_assessment', 'reject'],
};

afterEach(() => {
  setAdminLocale('en');
});

describe('Step 3 Admin Service Applications & Provider Separation', () => {
  it('renders V3 applications list with real stats and supports Arabic RTL mode', () => {
    renderWithAuth(
      <MemoryRouter>
        <ServiceApplicationsTable
          applications={[SAMPLE_LIST_ITEM]}
          summary={{
            total: 4,
            submitted: 1,
            under_review: 1,
            requirements_incomplete: 0,
            assessment_pending: 1,
            assessment_scheduled: 0,
            assessment_in_progress: 0,
            passed: 0,
            failed: 0,
            approved: 1,
            rejected: 0,
            revoked: 0,
          }}
          currentPage={1}
          total={1}
          isLoading={false}
          initialFilters={{ status: 'open', page: 1 }}
          onFilterChange={vi.fn()}
          onPageChange={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Sara Ahmed')).toBeInTheDocument();
    expect(screen.getAllByText('Wound Dressing').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Home Nursing').length).toBeGreaterThanOrEqual(1);

    act(() => {
      setAdminLocale('ar');
    });
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getAllByText('غيار على الجروح').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('طلبات اعتماد الخدمات')).toBeInTheDocument();
  });

  it('displays blockers, separated internal notes vs provider messages, and documents review in workspace', async () => {
    const user = userEvent.setup();
    renderWithAuth(
      <MemoryRouter>
        <ServiceApplicationDetail detail={SAMPLE_DETAIL} />
      </MemoryRouter>,
      { auth: { user: { id: 'o1', name: 'Owner', email: 'o@t.com', role: 'owner', permissions: [], status: 'active', createdAt: '', updatedAt: '', mfaEnabled: true } } },
    );

    expect(screen.getByText(/Approval Blockers \(3\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Please confirm BLS validity/i)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Notes & Messages/i }));
    expect(screen.getByText('Staff-only audit check passed')).toBeInTheDocument();
    expect(screen.getByText(/Internal Staff Notes \(Admin-Only\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Provider-Visible Messages/i)).toBeInTheDocument();
  });

  it('keeps initial Provider Onboarding strictly Interview-only with NO Practical Exams tab', () => {
    const onboardingApp: ProviderApplication = {
      id: 'app-gen-1',
      professionId: 'prof-1',
      status: 'interview_required',
      createdAt: '2026-12-01T00:00:00.000Z',
      providerId: {
        id: 'prov-1',
        fullName: 'Sara Ahmed',
        userId: { id: 'u1', email: 'sara@t.com', phone: '+201000000001' },
      },
    };

    renderWithAuth(
      <MemoryRouter>
        <ProviderApplicationDetail application={onboardingApp} />
      </MemoryRouter>,
      { auth: { user: { id: 'o1', name: 'Owner', email: 'o@t.com', role: 'owner', permissions: ['providers'], status: 'active', createdAt: '', updatedAt: '', mfaEnabled: true } } },
    );

    expect(screen.getByRole('tab', { name: /Interviews/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Practical Exams/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Schedule Practical Exam/i })).not.toBeInTheDocument();
  });

  it('renders Online Exams management stats, rows, and Question Bank trigger in EN and AR RTL', () => {
    renderWithAuth(
      <MemoryRouter>
        <OnlineExamsPanel />
      </MemoryRouter>,
      { auth: { user: { id: 'o1', name: 'Owner', email: 'o@t.com', role: 'owner', permissions: ['services'], status: 'active', createdAt: '', updatedAt: '', mfaEnabled: true } } },
    );

    expect(screen.getByText('Total Exams')).toBeInTheDocument();
    expect(screen.getByText('Published Exams')).toBeInTheDocument();
    expect(screen.getByText('Assigned Exams')).toBeInTheDocument();
    expect(screen.getByText('Wound Care Exam')).toBeInTheDocument();
    expect(screen.getByText('EXAM-ABC123')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Question Bank/i })).toBeInTheDocument();

    act(() => {
      setAdminLocale('ar');
    });
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByText('امتحان العناية بالجروح')).toBeInTheDocument();
  });

  it('renders Grade Attempts and Previous Attempts queues with retake trigger', () => {
    const { rerender } = renderWithAuth(
      <MemoryRouter>
        <ExamAttemptsPanel mode="grading" />
      </MemoryRouter>,
      { auth: { user: { id: 'o1', name: 'Owner', email: 'o@t.com', role: 'owner', permissions: ['services'], status: 'active', createdAt: '', updatedAt: '', mfaEnabled: true } } },
    );

    expect(screen.getByText('Grade Attempts')).toBeInTheDocument();
    expect(screen.getByText('Sara Ahmed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Grade/i })).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ExamAttemptsPanel mode="previous" />
      </MemoryRouter>,
    );

    expect(screen.getByText('Previous Attempts & Retakes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retake/i })).toBeInTheDocument();
  });
});
