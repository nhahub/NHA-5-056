/**
 * src/features/patients/pages/PatientsPage.tsx
 * ------------------------------------------------------------------
 * Main patients management page with URL-synced filters for both patients and verifications.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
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
import { useAccess } from '@/hooks/useAccess';
import { PageHeader } from '@/components/layout/PageHeader';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import type { VerificationActionResult } from '../types';

type PatientsTab = 'patients' | 'verifications';

export function PatientsPage() {
  const { text: adminText } = useAdminTextLocale()

  const access = useAccess();
  const canAccess = access.permissions.includes('patients');

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPatient, setSelectedPatient] = useState<string | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedVerification, setSelectedVerification] = useState<string | null>(null);
  const [verificationDialogOpen, setVerificationDialogOpen] = useState(false);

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

  const handleRejectVerification = async (id: string, reason: string): Promise<VerificationActionResult> => {
    const result = await rejectVerification(id, reason);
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

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => handleTabChange(value as PatientsTab)} className="w-full space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1">
          <TabsTrigger value="patients" className="min-w-0">
            <Users className="me-2 h-4 w-4 shrink-0" />{adminText("Patients (")}{patientsTotal})
          </TabsTrigger>
          <TabsTrigger value="verifications" className="min-w-0">
            <FileCheck className="me-2 h-4 w-4 shrink-0" />{adminText("Verifications (")}{verificationsTotal})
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
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{adminText("Verification Details")}</DialogTitle>
            <DialogDescription>{adminText("Review the submitted documents and record an identity decision.")}</DialogDescription>
          </DialogHeader>
          {selectedVerification && (
            <PatientVerificationDetail
              verificationId={selectedVerification}
              onClose={handleCloseVerification}
              onApprove={handleApproveVerification}
              onReject={handleRejectVerification}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
