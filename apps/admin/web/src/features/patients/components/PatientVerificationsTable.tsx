/**
 * src/features/patients/components/PatientVerificationsTable.tsx
 * ------------------------------------------------------------------
 * Patient verifications queue table with server-side search, filters, pagination, and actions.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import {
  Search,
  MoreHorizontal,
  Eye,
  Clock,
  Calendar,
  CheckCircle,
  XCircle,
  AlertCircle,
  FilterX,
  Loader2,
  AlertTriangle,
} from 'lucide-react';

import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { formatDateOnly, formatDateTime } from '@/lib/format';
import { queryErrorMessage } from '@/lib/queryError';
import { CARD_FLAG_TEXT } from '../cardFlags';

import { toast } from 'sonner';
import type {
  PatientVerificationListItem,
  PatientVerificationListParams,
  VerificationActionResult,
} from '../types';
import {
  getGenderLabel,
  getVerificationStatusBadgeClass,
  useDebouncedSearch,
} from '../hooks/usePatients';

interface PatientVerificationsTableProps {
  verifications: PatientVerificationListItem[];
  currentPage: number;
  total: number;
  onPageChange: (page: number) => void;
  onFilterChange: (filters: PatientVerificationListParams) => void;
  onSearchChange: (search: string) => void;
  initialFilters: PatientVerificationListParams;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  onRetry: () => void;
  onRowClick?: (verification: PatientVerificationListItem) => void;
  onApprove?: (id: string) => Promise<VerificationActionResult>;
  onReject?: (id: string, reason: string) => Promise<VerificationActionResult>;
}

const STATUS_OPTIONS: { value: 'pending' | 'verified' | 'rejected' | 'all'; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
];

const ITEMS_PER_PAGE = 20;

const VERIFICATION_STATUS_ICONS = {
  pending: Clock,
  verified: CheckCircle,
  rejected: XCircle,
} as const;

/**
 * Status indicator that pairs the colored badge with a leading icon and a
 * tooltip, so the status is readable without relying on color alone.
 */
function VerificationStatusBadge({ status }: { status: PatientVerificationListItem['status'] }) {
  const Icon = VERIFICATION_STATUS_ICONS[status] ?? Clock;
  const { text: adminText } = useAdminTextLocale();
  const label = adminText(status.charAt(0).toUpperCase() + status.slice(1));
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge className={`gap-1 ${getVerificationStatusBadgeClass(status)}`} tabIndex={0}>
          <Icon aria-hidden="true" />
          {label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function PatientVerificationsTable({
  verifications,
  currentPage,
  total,
  onPageChange,
  onFilterChange,
  onSearchChange,
  initialFilters,
  isLoading,
  isFetching,
  error,
  onRetry,
  onRowClick,
  onApprove,
  onReject,
}: PatientVerificationsTableProps) {
  const { text: adminText, t } = useAdminTextLocale()

  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedVerification, setSelectedVerification] = useState<PatientVerificationListItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const status = initialFilters.status || 'all';
  const search = initialFilters.search || '';
  const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
  const hasFilters = Boolean(search || status !== 'all');
  const isBeyondLastPage = currentPage > totalPages;
  const reasonLength = rejectionReason.trim().length;
  const handleSearch = useDebouncedSearch(onSearchChange, 300, search);

  const handleStatusChange = (value: NonNullable<PatientVerificationListParams['status']>) => {
    onFilterChange({
      page: 1,
      status: value === 'all' ? undefined : value,
    });
  };

  const clearFilters = () => {
    onFilterChange({ page: 1 });
  };

  const handleApprove = async (id: string) => {
    if (!onApprove || approvingId) return;
    setApprovingId(id);
    try {
      const result = await onApprove(id);
      if (!result.success) return;
    } catch (approveError) {
      toast.error(queryErrorMessage(approveError, 'Failed to approve verification'));
    } finally {
      setApprovingId(null);
    }
  };

  const handleOpenReject = (verification: PatientVerificationListItem) => {
    setSelectedVerification(verification);
    setRejectionReason('');
    setRejectDialogOpen(true);
  };

  const handleConfirmReject = async () => {
    if (!selectedVerification || !onReject || reasonLength < 5 || reasonLength > 500) return;
    setIsSubmitting(true);
    try {
      const result = await onReject(selectedVerification.id, rejectionReason.trim());
      if (!result.success) return;
      setRejectDialogOpen(false);
      setSelectedVerification(null);
      setRejectionReason('');
    } catch (rejectError) {
      toast.error(queryErrorMessage(rejectError, 'Failed to reject verification'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <Card aria-busy="true" aria-label={adminText("Loading verifications")}>
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <Skeleton className="h-10 w-48" />
              <Skeleton className="h-10 w-48" />
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{adminText("Patient")}</TableHead>
                  <TableHead>{adminText("Age")}</TableHead>
                  <TableHead>{adminText("Gender")}</TableHead>
                  <TableHead>{adminText("Governorate")}</TableHead>
                  <TableHead>{adminText("Submissions")}</TableHead>
                  <TableHead>{adminText("Status")}</TableHead>
                  <TableHead>{adminText("Submitted")}</TableHead>
                  <TableHead>{adminText("Reviewed")}</TableHead>
                  <TableHead className="w-32">{adminText("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index}>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center" role="alert">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <div>
            <h2 className="text-lg font-semibold">{adminText("Unable to load verifications")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {queryErrorMessage(error, 'Failed to load verifications')}
            </p>
          </div>
          <Button variant="outline" onClick={onRetry}>{adminText("Retry")}</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card aria-busy={isFetching}>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="relative w-full sm:max-w-sm">
              <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                key={search}
                type="search"
                placeholder={adminText("Search by patient, phone, location, or ID...")}
                defaultValue={search}
                onChange={(event) => handleSearch(event.target.value)}
                className="ps-10 pe-4"
                aria-label={adminText("Search verifications by patient, phone, location, or ID")}
              />
            </div>
            <Select value={status} onValueChange={handleStatusChange}>
              <SelectTrigger className="w-full sm:w-[180px]" aria-label={adminText("Filter by verification status")}>
                <SelectValue placeholder={adminText("Status")} />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {adminText(option.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button type="button" variant="ghost" onClick={clearFilters} className="w-full sm:w-auto">
                <FilterX className="me-1.5 h-4 w-4" aria-hidden="true" />{adminText("Clear filters")}</Button>
            )}
            <p className="text-sm text-muted-foreground sm:ms-auto" aria-live="polite">
              {isFetching ? adminText("Updating…") : t(`${total} ${total === 1 ? 'submission' : 'submissions'}`, `عدد الطلبات: ${total}`)}
            </p>
          </div>

          {isBeyondLastPage && (
            <div className="flex flex-col items-start justify-between gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-4 text-sm sm:flex-row sm:items-center" role="status">
              <p>{adminText("This page is beyond the available verification results.")}</p>
              <Button variant="outline" size="sm" onClick={() => onPageChange(totalPages)}>{adminText("Go to last page")}</Button>
            </div>
          )}

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{adminText("Patient")}</TableHead>
                  <TableHead>{adminText("Age")}</TableHead>
                  <TableHead>{adminText("Gender")}</TableHead>
                  <TableHead>{adminText("Governorate")}</TableHead>
                  <TableHead>{adminText("Submissions")}</TableHead>
                  <TableHead>{adminText("Status")}</TableHead>
                  <TableHead>{adminText("Submitted")}</TableHead>
                  <TableHead>{adminText("Reviewed")}</TableHead>
                  <TableHead className="w-32">{adminText("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {verifications.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                      {isBeyondLastPage
                        ? adminText("No verifications found on this page.")
                        : hasFilters
                          ? adminText("No verifications match your search or filters.")
                          : adminText("No verifications found.")}
                    </TableCell>
                  </TableRow>
                ) : (
                  verifications.map((verification) => (
                    <TableRow key={verification.id}>
                      <TableCell className="font-medium">
                        {onRowClick ? (
                          <Button
                            variant="link"
                            className="h-auto p-0 text-start font-medium"
                            onClick={() => onRowClick(verification)}
                            aria-label={adminText("View verification details for {p0}", {p0: String(verification.patient?.fullName || 'unknown patient')})}
                          >
                            {verification.patient?.fullName || adminText("Unknown patient")}
                          </Button>
                        ) : (
                          verification.patient?.fullName || <span className="text-muted-foreground">—</span>
                        )}
                        {verification.cardFlags?.length ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="ms-1.5 inline-flex align-middle text-destructive" role="img" aria-label={verification.cardFlags.map((flag) => t(CARD_FLAG_TEXT[flag].en, CARD_FLAG_TEXT[flag].ar)).join('، ')}>
                                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <ul className="space-y-0.5">
                                {verification.cardFlags.map((flag) => <li key={flag}>{t(CARD_FLAG_TEXT[flag].en, CARD_FLAG_TEXT[flag].ar)}</li>)}
                              </ul>
                            </TooltipContent>
                          </Tooltip>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {verification.patient?.age !== null && verification.patient?.age !== undefined
                          ? verification.patient.age
                          : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>{adminText(getGenderLabel(verification.patient?.gender ?? null))}</TableCell>
                      <TableCell>
                        {verification.patient?.governorate || <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="text-center font-mono">{verification.totalSubmissions}</TableCell>
                      <TableCell>
                        <VerificationStatusBadge status={verification.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 whitespace-nowrap">
                          <Calendar className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                          {formatDateOnly(verification.createdAt)}
                        </div>
                      </TableCell>
                      <TableCell>
                        {verification.reviewedAt ? (
                          <div className="flex items-center gap-1 whitespace-nowrap">
                            <Clock className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                            {formatDateOnly(verification.reviewedAt)}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {onRowClick && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onRowClick(verification)}
                              aria-label={adminText("View {p0} verification", {p0: String(verification.patient?.fullName || 'patient')})}
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={adminText("Actions for {p0}", {p0: String(verification.patient?.fullName || 'verification')})}
                              >
                                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuLabel>
                                {verification.patient?.fullName || adminText("Verification")}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              {onRowClick && (
                                <DropdownMenuItem onSelect={() => onRowClick(verification)}>
                                  <Eye className="me-2 h-4 w-4" aria-hidden="true" />{adminText("View Details")}</DropdownMenuItem>
                              )}
                              {verification.status === 'pending' && onApprove && onReject && (
                                <>
                                  {onRowClick && <DropdownMenuSeparator />}
                                  <DropdownMenuItem
                                    onSelect={() => void handleApprove(verification.id)}
                                    disabled={approvingId !== null}
                                  >
                                    {approvingId === verification.id ? (
                                      <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />
                                    ) : (
                                      <CheckCircle className="me-2 h-4 w-4" aria-hidden="true" />
                                    )}
                                    {approvingId === verification.id ? adminText("Approving…") : adminText("Approve")}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onSelect={() => handleOpenReject(verification)}>
                                    <XCircle className="me-2 h-4 w-4" aria-hidden="true" />{adminText("Reject")}</DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="pt-4">
              <Pagination
                currentPage={Math.min(currentPage, totalPages)}
                totalPages={totalPages}
                onPageChange={onPageChange}
                showFirstLast
                showPrevNext
                ariaLabel="Verifications pagination"
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{adminText("Reject Verification")}</DialogTitle>
            <DialogDescription>{adminText("Provide a reason for rejecting this verification. The patient will see this reason.")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedVerification && (
              <div className="space-y-2">
                <p className="text-sm">
                  <strong>{adminText("Patient:")}</strong> {selectedVerification.patient?.fullName || adminText("Unknown")}
                </p>
                <p className="text-sm text-muted-foreground">{adminText("Submitted:") + " "}{formatDateTime(selectedVerification.createdAt)}
                </p>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="rejectionReason">{adminText("Rejection Reason (required)")}</Label>
              <Textarea
                id="rejectionReason"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                placeholder={adminText("Enter the reason for rejection...")}
                rows={4}
                maxLength={500}
                required
                aria-describedby="rejectionReasonHelp"
              />
              <p id="rejectionReasonHelp" className="text-xs text-muted-foreground">{adminText("Use 5–500 characters.") + " "}{reasonLength}/500
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRejectDialogOpen(false)} disabled={isSubmitting}>{adminText("Cancel")}</Button>
            <Button
              type="button"
              onClick={handleConfirmReject}
              disabled={isSubmitting || reasonLength < 5}
              variant="destructive"
            >
              {isSubmitting ? adminText("Rejecting…") : adminText("Reject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
