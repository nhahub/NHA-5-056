/**
 * src/features/audit-logs/components/AuditLogsPage.tsx
 * ------------------------------------------------------------------
 * Audit Logs page - owner-only view of all audit log entries.
 */

'use client'
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { AuditLogsTable } from './AuditLogsTable'
import { useAuditLogsList } from '../hooks/useAuditLogs'
import { PageHeader } from '@/components/layout/PageHeader'

export function AuditLogsPage() {
  const { text: adminText } = useAdminTextLocale()

  const {
    logs,
    total,
    currentPage,
    isLoading,
    filters,
    setFilters,
    setPage,
  } = useAuditLogsList({})

  return (
    <div className="space-y-6">
      <PageHeader
        title={adminText("Audit Logs")}
        description={adminText("Owner-only access. Complete history of all important actions in the system.")}
      />

      <AuditLogsTable
        logs={logs}
        currentPage={currentPage}
        total={total}
        onPageChange={setPage}
        onFilterChange={setFilters}
        initialFilters={filters}
        isLoading={isLoading}
      />
    </div>
  )
}