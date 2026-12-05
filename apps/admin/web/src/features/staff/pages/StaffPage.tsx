/**
 * src/features/staff/pages/StaffPage.tsx
 * ------------------------------------------------------------------
 * Main staff management page with URL-synced filters and detail view.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Shield, X } from 'lucide-react';

import { StaffTable } from '../components/StaffTable';
import { StaffDetail } from '../components/StaffDetail';
import { useStaff } from '../hooks/useStaff';
import { useAccess } from '@/hooks/useAccess';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/PageHeader';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import type { Staff, StaffRole, StaffPermissions, StaffListParams } from '../types';

interface StaffPageProps {
  currentUserRole?: StaffRole;
  currentUserPermissions?: StaffPermissions;
}

export function StaffPage({ currentUserRole, currentUserPermissions }: StaffPageProps) {
  const { text: adminText } = useAdminTextLocale()

  const access = useAccess();
  const resolvedRole = currentUserRole || access.role || 'admin';
  const resolvedPermissions: StaffPermissions = currentUserPermissions ?? (access.permissions as StaffPermissions);
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedStaff, setSelectedStaff] = useState<Staff | undefined>(undefined);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);

  // Parse URL params for filters
  const page = parseInt(searchParams.get('page') || '1', 10);
  const status = (searchParams.get('status') as StaffListParams['status']) || undefined;

  // Fetch staff with URL-synced filters
  const { staff, currentPage, total, isLoading, refetch } = useStaff({
    page,
    limit: 20,
    status,
  });

  const handleFilterChange = (filters: StaffListParams) => {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.page && filters.page > 1) params.set('page', String(filters.page));
    setSearchParams(params, { replace: true });
  };

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams);
    if (newPage > 1) params.set('page', String(newPage));
    else params.delete('page');
    setSearchParams(params, { replace: true });
  };

  const handleCloseDetail = () => {
    setDetailDialogOpen(false);
    setSelectedStaff(undefined);
  };

  const handleRefresh = () => {
    refetch();
  };

  // Staff management requires owner or super-admin role
  const canManageStaff = resolvedRole === 'owner' || resolvedRole === 'super-admin';

  if (!canManageStaff) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <PageHeader title={adminText("Staff Management")} description={adminText("Manage admin staff accounts and permissions")} />
        </div>
        <div className="rounded-lg border p-6 text-center">
          <Shield className="mx-auto h-12 w-12 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-medium">{adminText("Access Denied")}</h3>
          <p className="mt-2 text-muted-foreground">{adminText("You need to be an Owner or Super Admin to manage staff members.")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader title={adminText("Staff Management")} description={adminText("Manage admin staff accounts and permissions")} />
      </div>

      {/* Staff Table */}
      <StaffTable
        staff={staff}
        currentPage={currentPage}
        total={total}
        onPageChange={handlePageChange}
        onFilterChange={handleFilterChange}
        initialFilters={{ status, page }}
        isLoading={isLoading}
        currentUserRole={resolvedRole}
        currentUserPermissions={resolvedPermissions}
      />

      {/* Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <DialogTitle className="text-lg">{adminText("Staff Details")}</DialogTitle>
            <Button variant="ghost" size="icon" onClick={handleCloseDetail}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <StaffDetail
            staff={selectedStaff}
            currentUserRole={resolvedRole}
            currentUserPermissions={resolvedPermissions}
            onClose={handleCloseDetail}
            onRefresh={handleRefresh}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}