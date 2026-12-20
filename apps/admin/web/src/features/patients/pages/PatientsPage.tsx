import type { PatientEvidenceSlot } from '../types';
/**
 * src/features/patients/pages/PatientsPage.tsx
 * ------------------------------------------------------------------
 * Main patients management page with URL-synced filters for both patients and verifications.
 */

'use client';
import { AssistanceQueue } from '@/features/verification/components/AssistanceQueue';

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Users, FileCheck, Shield } from 'lucide-react';
import { toast } from 'sonner';

import { PatientsTable } from '../components/PatientsTable';
import { PatientDetail } from '../components/PatientDetail';
import { PatientVerificationsTable } from '../components/PatientVerificationsTable';
import { PatientVerificationDetail } from '../components/PatientVerificationDetail';
import {
  usePatientsList,
  usePatientDetail,
  useVerificationsList,
  useVerificationActions,
} from '../hooks/usePatients';
import { useGetVerificationsQuery } from '../api/endpoints';
import { useAccess } from '@/hooks/useAccess';
import { PageHeader } from '@/components/layout/PageHeader';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import type { VerificationActionResult } from '../types';

type PatientsTab = 'patients' | 'verifications';

export function PatientsPage() {
  const { text: adminText, t } = useAdminTextLocale()

  const access = useAccess();
  const canAccess = access.permissions.includes('patients');

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPatient, setSelectedPatient] = useState<string | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedVerification, setSelectedVerification] = useState<string | null>(null);
  const [verificationDialogOpen, setVerificationDialogOpen] = useState(false);
  // Submissions decided in this dialog session, so the queue never reopens one while the list is still refetching.
  const [decidedIds, setDecidedIds] = useState<string[]>([]);

  // Keep the active tab in sync with the URL (`?tab=`).
  const urlTab = searchParams.get('tab');
  const activeTab: 'patients' | 'verifications' =
    urlTab === 'verifications' || urlTab === 'patients' ? urlTab : 'patients';

  // Patients list
  const {
    patients,
    total: patientsTotal,
    currentPage: patientsPage,
    isLoading: patientsLoading,
    isFetching: patientsFetching,
    refetch: refetchPatients,
    error: patientsError,
    currentFilters: patientsFilters,
    handleFilterChange: handlePatientsFilterChange,
    handleSearchChange: handlePatientsSearchChange,
    handlePageChange: handlePatientsPageChange,
  } = usePatientsList();

  // Patient detail (fetched by id, so verifications/location are complete)
  const {
    patient: patientDetail,
    isLoading: patientDetailLoading,
    error: patientDetailError,
    refetch: refetchPatientDetail,
  } = usePatientDetail(detailDialogOpen ? selectedPatient : null);

  // Verifications list
  const {
    verifications,
    total: verificationsTotal,
    currentPage: verificationsPage,
    isLoading: verificationsLoading,
    isFetching: verificationsFetching,
    refetch: refetchVerifications,
    error: verificationsError,
    currentFilters: verificationsFilters,
    handleFilterChange: handleVerificationsFilterChange,
    handleSearchChange: handleVerificationsSearchChange,
    handlePageChange: handleVerificationsPageChange,
  } = useVerificationsList();

  // Verification actions
  const { approveVerification, rejectVerification } = useVerificationActions();

  // How many submissions wait for a decision, shown on the tab whatever filter the table has.
  const { currentData: pendingSummary } = useGetVerificationsQuery(
    { page: 1, limit: 1, status: 'pending' },
    { skip: !canAccess },
  );
  const pendingCount = pendingSummary?.total ?? 0;

  // The pending submission that opens after the current decision: the next one down the table, else the first one above.
  const nextPending = useMemo(() => {
    if (!selectedVerification) return null;
    const currentIndex = verifications.findIndex((item) => item.id === selectedVerification);
    const open = verifications.filter(
      (item) => item.status === 'pending' && item.id !== selectedVerification && !decidedIds.includes(item.id),
    );
    return open.find((item) => verifications.indexOf(item) > currentIndex) ?? open[0] ?? null;
  }, [verifications, selectedVerification, decidedIds]);

  const handleTabChange = (tab: string) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', tab as PatientsTab);
    setSearchParams(params, { replace: true });
  };

  const handlePatientClick = (patient: { id: string }) => {
    setSelectedPatient(patient.id);
    setDetailDialogOpen(true);
  };

  const handleCloseDetail = () => {
    setDetailDialogOpen(false);
    setSelectedPatient(null);
  };

  const handleVerificationClick = (verification: { id: string }) => {
    setSelectedVerification(verification.id);
    setVerificationDialogOpen(true);
  };

  const handleCloseVerification = () => {
    setVerificationDialogOpen(false);
    setSelectedVerification(null);
    setDecidedIds([]);
  };

  // After a decision, go straight to the next pending submission; close when the page has none left.
  const handleVerificationDecided = (id: string) => {
    setDecidedIds((list) => [...list, id]);
    if (nextPending) {
      setSelectedVerification(nextPending.id);
    } else {
      handleCloseVerification();
      toast.info(t('No pending submissions left on this page.', 'لا توجد طلبات معلقة أخرى في هذه الصفحة.'));
    }
  };

  const handleApproveVerification = async (id: string): Promise<VerificationActionResult> => {
    const result = await approveVerification(id);
    if (result.success) {
      toast.success(adminText("Verification approved"));
      refetchVerifications();
      refetchPatients();
    } else {
      toast.error(result.error ?? 'Failed to approve verification');
    }
    return result;
  };

  const handleRejectVerification = async (id: string, reason: string, keepSlots?: PatientEvidenceSlot[]): Promise<VerificationActionResult> => {
    const result = await rejectVerification(id, reason, keepSlots);
    if (result.success) {
      toast.success(adminText("Verification rejected"));
      refetchVerifications();
      refetchPatients();
    } else {
      toast.error(result.error ?? 'Failed to reject verification');
    }
    return result;
  };

  if (!canAccess) {
    return (
      <div className="space-y-6">
        <PageHeader title={adminText("Patients")} description={adminText("Manage patients and identity verifications")} />
        <div className="rounded-lg border p-6 text-center">
          <Shield className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-medium">{adminText("Access Denied")}</h3>
          <p className="mt-2 text-muted-foreground">{adminText("You need the 'patients' permission to access this page.")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={adminText("Patients")} description={adminText("Manage patients and identity verifications")} />

      <AssistanceQueue role="patient" />
      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => handleTabChange(value as PatientsTab)} className="w-full space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1">
          <TabsTrigger value="patients" className="min-w-0">
            <Users className="me-2 h-4 w-4 shrink-0" />{adminText("Patients (")}{patientsTotal})
          </TabsTrigger>
          <TabsTrigger value="verifications" className="min-w-0">
            <FileCheck className="me-2 h-4 w-4 shrink-0" />{adminText("Verifications (")}{verificationsTotal})
            {pendingCount > 0 ? (
              <span className="ms-2 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-semibold text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
                {t(`${pendingCount} waiting`, `${pendingCount} بانتظار المراجعة`)}
              </span>
            ) : null}
          </TabsTrigger>
        </TabsList>

        {/* Patients Tab */}
        <TabsContent value="patients" className="space-y-4">
          <PatientsTable
            patients={patients}
            currentPage={patientsPage}
            total={patientsTotal}
            onPageChange={handlePatientsPageChange}
            onFilterChange={handlePatientsFilterChange}
            onSearchChange={handlePatientsSearchChange}
            initialFilters={patientsFilters}
            isLoading={patientsLoading}
            isFetching={patientsFetching}
            error={patientsError}
            onRetry={() => void refetchPatients()}
            onRowClick={handlePatientClick}
          />
        </TabsContent>

        {/* Verifications Tab */}
        <TabsContent value="verifications" className="space-y-4">
          <PatientVerificationsTable
            verifications={verifications}
            currentPage={verificationsPage}
            total={verificationsTotal}
            onPageChange={handleVerificationsPageChange}
            onFilterChange={handleVerificationsFilterChange}
            onSearchChange={handleVerificationsSearchChange}
            initialFilters={verificationsFilters}
            isLoading={verificationsLoading}
            isFetching={verificationsFetching}
            error={verificationsError}
            onRetry={() => void refetchVerifications()}
            onRowClick={handleVerificationClick}
            onApprove={handleApproveVerification}
            onReject={handleRejectVerification}
          />
        </TabsContent>
      </Tabs>

      {/* Patient Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={(open) => {
        if (!open) handleCloseDetail();
      }}>
        <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{adminText("Patient Details")}</DialogTitle>
            <DialogDescription>{adminText("Review the patient account and identity verification history.")}</DialogDescription>
          </DialogHeader>
          <PatientDetail
            patient={patientDetail}
            isLoading={patientDetailLoading}
            error={patientDetailError}
            onRetry={() => void refetchPatientDetail()}
          />
        </DialogContent>
      </Dialog>

      {/* Verification Detail Dialog */}
      <Dialog open={verificationDialogOpen} onOpenChange={(open) => {
        if (!open) handleCloseVerification();
      }}>
        <DialogContent className="max-w-5xl max-h-[92dvh] overflow-y-auto">
          {/* The patient's name heads the view itself; the dialog keeps its title for screen readers. */}
          <DialogHeader className="sr-only">
            <DialogTitle>{adminText("Verification Details")}</DialogTitle>
            <DialogDescription>{adminText("Review the submitted documents and record an identity decision.")}</DialogDescription>
          </DialogHeader>
          {selectedVerification && (
            <PatientVerificationDetail
              key={selectedVerification}
              verificationId={selectedVerification}
              onClose={handleCloseVerification}
              onApprove={handleApproveVerification}
              onReject={handleRejectVerification}
              onDecided={handleVerificationDecided}
              nextLabel={nextPending ? nextPending.patient?.fullName || t('Unnamed patient', 'مريض بدون اسم') : null}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
