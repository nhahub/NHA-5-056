/**
 * src/features/audit-logs/components/AuditLogsTable.tsx
 * ------------------------------------------------------------------
 * Audit logs data table with filtering, sorting, and pagination.
 * Owner-only access.
 */

'use client'
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState, useCallback } from 'react'
import { Filter, User, Clock } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Pagination } from '@/components/ui/pagination'
import { formatDate } from '@/lib/format'
import {
  type AuditLogEntry,
  getActionLabel,
  ACTION_TEXT,
  getActionBadgeClass,
  type AuditLogsQueryParams,
} from '../types'

interface AuditLogsTableProps {
  logs: AuditLogEntry[]
  currentPage: number
  total: number
  onPageChange: (page: number) => void
  onFilterChange: (filters: AuditLogsQueryParams) => void
  initialFilters: AuditLogsQueryParams
  isLoading: boolean
}

export function AuditLogsTable({
  logs,
  currentPage,
  total,
  onPageChange,
  onFilterChange,
  initialFilters,
  isLoading,
}: AuditLogsTableProps) {
  const { text: adminText, t } = useAdminTextLocale()
  const actionText = (action: string) => (ACTION_TEXT[action] ? t(ACTION_TEXT[action].en, ACTION_TEXT[action].ar) : adminText(getActionLabel(action)))

  const [actionFilter, setActionFilter] = useState(initialFilters.action || 'all')
  const [actorFilter, setActorFilter] = useState(initialFilters.actor || '')

  const handleFilterChange = useCallback(() => {
    onFilterChange({
      action: actionFilter === 'all' ? undefined : actionFilter,
      actor: actorFilter.trim() || undefined,
      page: 1,
    })
  }, [onFilterChange, actionFilter, actorFilter])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    handleFilterChange()
  }

  const totalPages = Math.ceil(total / (initialFilters.limit || 20))

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xl">{adminText("Audit Logs")}</CardTitle>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {total}{" " + adminText("entries")}</span>
        </div>
      </CardHeader>
      <CardContent>
        {/* Filters */}
        <form onSubmit={handleSearchSubmit} className="mb-4 flex flex-wrap items-end gap-2.5 rounded-lg bg-muted/30 p-4">
          <div className="min-w-[220px] flex-[1_1_260px]">
            <Label htmlFor="action" className="sr-only">{adminText("Action")}</Label>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger id="action" className="h-10 rounded-lg">
                <SelectValue placeholder={adminText("Filter by action")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{adminText("All Actions")}</SelectItem>
                {[
                  'login.success',
                  'login.failed',
                  'logout.success',
                  'staff.created',
                  'staff.updated',
                  'staff.deactivated',
                  'staff.activated',
                  'staff.role_changed',
                  'application.approved',
                  'application.rejected',
                  'application.withdrawn',
                  'document.approved',
                  'document.rejected',
                  'document.uploaded',
                  'patient.created',
                  'patient.updated',
                  'verification.approved',
                  'verification.rejected',
                  'service.created',
                  'service.updated',
                  'service.published',
                  'service.unpublished',
                  'booking.created',
                  'booking.cancelled',
                  'booking.completed',
                  'topup.created',
                  'topup.approved',
                  'topup.rejected',
                  'commission.updated',
                  'balance.adjusted',
                  'role.assigned',
                  'role.removed',
                  'password.reset',
                  'mfa.enrolled',
                  'mfa.verified',
                  'mfa.disabled',
                  ...Object.keys(ACTION_TEXT),
                ].map((action) => (
                  <SelectItem key={action} value={action}>
                    {actionText(action)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-[240px] flex-[1_1_280px] items-center gap-2">
            <Label htmlFor="actorId" className="shrink-0 text-sm font-medium whitespace-nowrap">{adminText("Actor ID:")}</Label>
            <Input
              id="actorId"
              type="text"
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg"
              placeholder={adminText("Enter staff ID")}
            />
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button type="submit" className="h-10 rounded-lg">
              <Filter className="me-2 h-4 w-4" aria-hidden="true" />{adminText("Apply Filters")}
            </Button>
            <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={() => {
              setActionFilter('all')
              setActorFilter('')
              onFilterChange({ page: 1 })
            }}>{adminText("Clear")}</Button>
          </div>
        </form>

        {/* Table */}
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[160px]">{adminText("Timestamp")}</TableHead>
                <TableHead>{adminText("Action")}</TableHead>
                <TableHead className="w-[140px]">{adminText("Actor")}</TableHead>
                <TableHead>{adminText("Target")}</TableHead>
                <TableHead className="w-[100px]">{adminText("Model")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">{adminText("Loading...")}</TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{adminText("No audit logs found")}</TableCell>
                </TableRow>
              ) : (
                logs.map((log, index) => (
                  <TableRow key={log.id || `${log.action}-${log.createdAt}-${index}`}>
                    <TableCell className="whitespace-nowrap font-mono text-sm">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        {formatDate(log.createdAt, { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getActionBadgeClass(log.action)}>
                        {actionText(log.action)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {log.actor ? (
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">{log.actor.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {log.actor.email} · {adminText(log.actor.role)}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">{adminText("System")}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {log.target ? (
                        <div>
                          {typeof log.target.id === 'string' && log.target.id ? (
                            <div className="font-mono text-sm">{log.target.id.slice(0, 8)}...</div>
                          ) : (
                            <div className="text-sm text-muted-foreground">{adminText("Target ID unavailable")}</div>
                          )}
                          {log.target.name && <div className="text-xs text-muted-foreground">{log.target.name}</div>}
                          {log.target.status && (
                            <Badge variant="outline" className="mt-1">{adminText(log.target.status)}</Badge>
                          )}
                          {log.target.documentType && (
                            <Badge variant="secondary" className="mt-1">{log.target.documentType}</Badge>
                          )}
                          {log.target.code && (
                            <Badge variant="secondary" className="mt-1">{log.target.code}</Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {log.targetModel || '—'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-muted-foreground">{adminText("Page") + " "}{currentPage}{" " + adminText("of") + " "}{totalPages} — {total}{" " + adminText("entries")}</span>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={onPageChange}
              showFirstLast={false}
              showPrevNext={true}
              ariaLabel="Audit logs pagination"
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}