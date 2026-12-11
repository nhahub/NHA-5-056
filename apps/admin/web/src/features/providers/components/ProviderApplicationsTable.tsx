
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/providers/components/ProviderApplicationsTable.tsx
 * ------------------------------------------------------------------
 * Provider applications queue table with status/profession filters,
 * loaded-page search, verification progress, and safe nested property lookup.
 */

import { useMemo, useRef } from 'react';
import {
  Eye,
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CheckCircle2,
  Clock,
  FilterX,
  Inbox,
  AlertTriangle,
  Users,
} from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useProfessions } from '@/features/professions/hooks/useProfessions';
import { ROUTES } from '@/routes/paths';
import { formatDateTime, formatEnumLabel, getInitials } from '@/lib/format';
import { queryErrorMessage } from '@/lib/queryError';
import {
  PROVIDER_APPLICATION_STATUS_FILTERS,
  getStatusBadgeVariant,
  useProviderApplications,
} from '../hooks/useProviders';
import {
  getApplicationProfessionId,
  getApplicationProviderContact,
  getApplicationProviderName,
  type ProviderApplicationFilters,
  type ProviderApplicationStatus,
} from '../types';

interface ProviderApplicationsTableProps {
  filters: ProviderApplicationFilters;
  onFiltersChange: (next: ProviderApplicationFilters) => void;
}

/**
 * Progress track showing how many applicable registration verification checks
 * (identity, license, experience, and interview when required) have been verified.
 */
function VerificationProgress({ verified, total }: { verified: number; total: number }) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <div
      className="flex items-center gap-2"
      aria-label={adminText("{p0} of {p1} credential checks verified", {p0: String(verified), p1: String(total)})}
    >
      <div className="flex items-center gap-1" aria-hidden="true">
        {Array.from({ length: total }).map((_, index) => (
          <span
            key={index}
            className={`h-1.5 w-4 rounded-full transition-colors ${
              index < verified ? 'bg-primary' : 'bg-border'
            }`}
          />
        ))}
      </div>
      <span className="text-xs font-medium tabular-nums text-muted-foreground">
        {verified}/{total}
      </span>
    </div>
  );
}

export function ProviderApplicationsTable({
  filters,
  onFiltersChange,
}: ProviderApplicationsTableProps) {
  const { text: adminText } = useAdminTextLocale()

  const location = useLocation();
  const { professions } = useProfessions('all');
  const searchQuery = filters.search ?? '';
  const refreshInFlightRef = useRef(false);

  const {
    applications,
    total,
    currentPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useProviderApplications({
    status: filters.status,
    professionId: filters.professionId,
    page: filters.page,
    limit: filters.limit,
  });

  const professionMap = useMemo(() => {
    const map = new Map<string, { nameEn: string; nameAr: string; code: string }>();
    for (const prof of professions) {
      map.set(prof.id, prof);
    }
    return map;
  }, [professions]);

  const filteredApplications = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    if (!needle) return applications;
    return applications.filter((app) => {
      const name = getApplicationProviderName(app).toLowerCase();
      const contact = getApplicationProviderContact(app);
      return (
        name.includes(needle) ||
        (contact.email?.toLowerCase().includes(needle) ?? false) ||
        (contact.phone?.toLowerCase().includes(needle) ?? false) ||
        app.id.toLowerCase().includes(needle)
      );
    });
  }, [applications, searchQuery]);

  const limit = filters.limit ?? 20;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const hasActiveFilters = Boolean(searchQuery.trim() || filters.status || filters.professionId);

  const resetFilters = () => {
    onFiltersChange({ page: 1, limit: filters.limit });
  };

  const refreshApplications = async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    try {
      await refetch().unwrap();
      toast.success(adminText("Provider applications refreshed"));
    } catch (refreshError) {
      toast.error(queryErrorMessage(refreshError, 'Failed to refresh provider applications'));
    } finally {
      refreshInFlightRef.current = false;
    }
  };

  const shownCount = filteredApplications.length;

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        {/* Toolbar: search grows (capped), filters and actions sit beside it.
            The divider spans the same inner width as the table below. */}
        <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="relative w-full lg:min-w-[16rem] lg:max-w-md lg:flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label={adminText("Filter the current page by name, email, phone or application id")}
              placeholder={adminText("Filter current page by name, email, phone...")}
              value={searchQuery}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              className="ps-9"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Select
              value={filters.status ?? 'all'}
              onValueChange={(value) =>
                onFiltersChange({
                  ...filters,
                  status: value === 'all' ? undefined : (value as ProviderApplicationStatus),
                  page: 1,
                })
              }
            >
              <SelectTrigger className="w-full sm:w-[190px]" aria-label={adminText("Filter by application status")}>
                <SelectValue placeholder={adminText("All Statuses")} />
              </SelectTrigger>
              <SelectContent>
                {PROVIDER_APPLICATION_STATUS_FILTERS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {adminText(opt.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.professionId ?? 'all'}
              onValueChange={(value) =>
                onFiltersChange({
                  ...filters,
                  professionId: value === 'all' ? undefined : value,
                  page: 1,
                })
              }
            >
              <SelectTrigger className="w-full sm:w-[190px]" aria-label={adminText("Filter by profession")}>
                <SelectValue placeholder={adminText("All Professions")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{adminText("All Professions")}</SelectItem>
                {professions.map((prof) => (
                  <SelectItem key={prof.id} value={prof.id}>
                    {prof.nameEn || prof.nameAr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                onClick={resetFilters}
                className="w-full shrink-0 text-muted-foreground sm:w-auto"
              >
                <FilterX className="me-1.5 h-4 w-4" />{adminText("Clear filters")}</Button>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={refreshApplications}
              disabled={isFetching}
              aria-label={adminText("Refresh applications")}
              className="w-full shrink-0 sm:w-auto"
            >
              <RefreshCw className={`me-1.5 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />{adminText("Refresh")}</Button>
          </div>
        </div>

        {isError ? (
          <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="flex-1">{queryErrorMessage(error, 'Failed to load provider applications')}</div>
            <Button variant="outline" size="sm" onClick={refreshApplications} disabled={isFetching}>
              <RefreshCw className={`me-1.5 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />{adminText("Retry")}</Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{adminText("Applicant")}</TableHead>
                  <TableHead>{adminText("Profession")}</TableHead>
                  <TableHead>{adminText("Verification Progress")}</TableHead>
                  <TableHead>{adminText("Status")}</TableHead>
                  <TableHead>{adminText("Submitted")}</TableHead>
                  <TableHead className="text-end">{adminText("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, index) => (
                    <TableRow key={`skeleton-${index}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-9 w-9 rounded-full" />
                          <div className="space-y-1.5">
                            <Skeleton className="h-3.5 w-32" />
                            <Skeleton className="h-3 w-44" />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><Skeleton className="h-3.5 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-3.5 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-5 w-24 rounded-full" /></TableCell>
                      <TableCell><Skeleton className="h-3.5 w-28" /></TableCell>
                      <TableCell><Skeleton className="ms-auto h-8 w-20" /></TableCell>
                    </TableRow>
                  ))
                ) : filteredApplications.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="py-12">
                      <div className="flex flex-col items-center justify-center gap-2 text-center">
                        {hasActiveFilters ? (
                          <>
                            <FilterX className="h-8 w-8 text-muted-foreground/60" />
                            <p className="text-sm font-medium">{adminText("No matching applications")}</p>
                            <p className="max-w-sm text-xs text-muted-foreground">{adminText("Try a different search term or clear the active filters.")}</p>
                            <Button variant="outline" size="sm" className="mt-2" onClick={resetFilters}>{adminText("Clear filters")}</Button>
                          </>
                        ) : (
                          <>
                            <Inbox className="h-8 w-8 text-muted-foreground/60" />
                            <p className="text-sm font-medium">{adminText("No provider applications yet")}</p>
                            <p className="max-w-sm text-xs text-muted-foreground">{adminText("New onboarding applications will appear here for review.")}</p>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredApplications.map((app) => {
                    const name = getApplicationProviderName(app);
                    const contact = getApplicationProviderContact(app);
                    const contactLine = contact.email || contact.phone || app.id;
                    const profId = getApplicationProfessionId(app);
                    const profObj =
                      typeof app.professionId === 'object' && app.professionId
                        ? app.professionId
                        : profId
                          ? professionMap.get(profId)
                          : undefined;
                    const profLabel = profObj?.nameEn || profObj?.nameAr || '—';

                    const verif = app.verification;
                    const applicableChecks = verif
                      ? [
                          verif.identity,
                          verif.license,
                          verif.experience,
                          ...(verif.interview && verif.interview !== 'not_required' ? [verif.interview] : []),
                        ]
                      : [];
                    const totalChecks = applicableChecks.length || 3;
                    const verifiedChecks = applicableChecks.filter((state) => state === 'verified').length;
                    const passedInterview =
                      app.status === 'interview_required' &&
                      (app.interviewPassed || verif?.interview === 'verified');

                    return (
                      <TableRow key={app.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
                            >
                              {getInitials(name)}
                            </span>
                            <div className="min-w-0 max-w-[220px]">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div
                                    className="truncate font-semibold text-foreground"
                                    tabIndex={0}
                                  >
                                    {name}
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>{name}</TooltipContent>
                              </Tooltip>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div
                                    className="truncate text-xs text-muted-foreground"
                                    tabIndex={0}
                                  >
                                    {contactLine}
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>{contactLine}</TooltipContent>
                              </Tooltip>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {profLabel === '—' ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="block max-w-[180px] truncate" tabIndex={0}>
                                  {profLabel}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>{profLabel}</TooltipContent>
                            </Tooltip>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <VerificationProgress verified={verifiedChecks} total={totalChecks} />
                            {app.readyToApprove ? (
                              <Badge variant="success" className="gap-1">
                                <CheckCircle2 className="h-3 w-3" />{adminText("Ready")}</Badge>
                            ) : (
                              <Badge variant="outline" className="gap-1">
                                <Clock className="h-3 w-3" />{adminText("Incomplete")}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              passedInterview
                                ? app.readyToApprove
                                  ? 'success'
                                  : 'info'
                                : getStatusBadgeVariant(app.status)
                            }
                          >
                            {passedInterview
                              ? adminText("Interview Passed")
                              : adminText(formatEnumLabel(app.status))}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(app.submittedAt || app.createdAt)}
                        </TableCell>
                        <TableCell className="text-end">
                          <Button size="sm" variant="outline" asChild>
                            <Link
                              to={`${ROUTES.providerApplication(app.id)}${location.search}`}
                              aria-label={adminText("Review {p0}'s application", {p0: String(name)})}
                            >
                              <Eye className="me-1.5 h-3.5 w-3.5" />{adminText("Review")}</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {shownCount > 0 ? (
                <>{adminText("Showing") + " "}<span className="font-medium text-foreground">{shownCount}</span>{" " + adminText("of")}{' '}
                  <span className="font-medium text-foreground">{total}</span> {adminText(total === 1 ? "application" : "Applications")}
                </>
              ) : (
                <>
                  <span className="font-medium text-foreground">{total}</span> {adminText(total === 1 ? "application" : "Applications")}{" " + adminText("total")}</>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline">{adminText("Page") + " "}{currentPage}{" " + adminText("of") + " "}{totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onFiltersChange({ ...filters, page: Math.max(1, currentPage - 1) })}
              disabled={currentPage <= 1 || isLoading}
            >
              <ChevronLeft className="h-4 w-4 me-1" />{adminText("Previous")}</Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                onFiltersChange({ ...filters, page: Math.min(totalPages, currentPage + 1) })
              }
              disabled={currentPage >= totalPages || isLoading}
            >{adminText("Next")}<ChevronRight className="h-4 w-4 ms-1" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
