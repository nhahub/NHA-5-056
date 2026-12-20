/**
 * src/features/patients/components/PatientsTable.tsx
 * ------------------------------------------------------------------
 * Patients list table with server-side search, filters, pagination, and detail actions.
 */

'use client';
import { IdentityAvatar } from '@/components/shared/IdentityAvatar';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { Search, Filter, Eye, Calendar, MapPin, AlertCircle } from 'lucide-react';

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
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDateOnly } from '@/lib/format';
import { queryErrorMessage } from '@/lib/queryError';

import type { PatientListItem, PatientIdentityStatus, PatientListParams } from '../types';
import { getIdentityStatusBadgeClass, getGenderLabel, useDebouncedSearch } from '../hooks/usePatients';

interface PatientsTableProps {
  patients: PatientListItem[];
  currentPage: number;
  total: number;
  onPageChange: (page: number) => void;
  onFilterChange: (filters: PatientListParams) => void;
  onSearchChange: (search: string) => void;
  initialFilters: PatientListParams;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  onRetry: () => void;
  onRowClick?: (patient: PatientListItem) => void;
}

const IDENTITY_STATUS_OPTIONS: { value: PatientIdentityStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'verified', label: 'Verified' },
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'none', label: 'None' },
];

export function PatientsTable({
  patients,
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
}: PatientsTableProps) {
  const { text: adminText } = useAdminTextLocale()

  const identityStatus = initialFilters.identityStatus || 'all';
  const totalPages = Math.ceil(total / 20) || 1;
  const hasFilters = Boolean(initialFilters.search || identityStatus !== 'all');
  const handleSearch = useDebouncedSearch(onSearchChange, 300, initialFilters.search || '');

  const handleIdentityStatusChange = (value: PatientIdentityStatus | 'all') => {
    onFilterChange({
      ...initialFilters,
      identityStatus: value === 'all' ? undefined : value,
      page: 1,
    });
  };

  if (isLoading) {
    return (
      <Card aria-busy="true" aria-label={adminText("Loading patients")}>
        <CardContent className="p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <Skeleton className="h-10 w-48" />
              <Skeleton className="h-10 w-48" />
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{adminText("Name")}</TableHead>
                  <TableHead>{adminText("Contact")}</TableHead>
                  <TableHead>{adminText("Gender")}</TableHead>
                  <TableHead>{adminText("Governorate")}</TableHead>
                  <TableHead>{adminText("Identity Status")}</TableHead>
                  <TableHead>{adminText("Account")}</TableHead>
                  <TableHead>{adminText("Created")}</TableHead>
                  <TableHead className="w-24">{adminText("Actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={index}>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-16" /></TableCell>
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
            <h2 className="text-lg font-semibold">{adminText("Unable to load patients")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {queryErrorMessage(error, 'Failed to load patients')}
            </p>
          </div>
          <Button variant="outline" onClick={onRetry}>{adminText("Retry")}</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card aria-busy={isFetching}>
      <CardContent className="space-y-4 p-4">
        {/* Toolbar: search grows (capped), filters sit beside it, the count pins
            to the end. The divider spans the same inner width as the table. */}
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:min-w-[14rem] sm:max-w-md sm:flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              key={initialFilters.search || ''}
              type="search"
              placeholder={adminText("Search by name, phone, or governorate...")}
              defaultValue={initialFilters.search || ''}
              onChange={(event) => handleSearch(event.target.value)}
              className="ps-10 pe-4"
              aria-label={adminText("Search patients by name, phone, or governorate")}
            />
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
            <Filter className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Select value={identityStatus} onValueChange={handleIdentityStatusChange}>
              <SelectTrigger
                className="w-full min-w-0 sm:w-[190px]"
                aria-label={adminText("Filter by identity status")}
              >
                <SelectValue placeholder={adminText("Identity Status")} />
              </SelectTrigger>
              <SelectContent>
                {IDENTITY_STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {adminText(option.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-sm text-muted-foreground sm:ms-auto" aria-live="polite">
            {isFetching ? adminText("Updating…") : `${total} ${total === 1 ? 'patient' : 'patients'}`}
          </p>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{adminText("Name")}</TableHead>
                <TableHead>{adminText("Contact")}</TableHead>
                <TableHead>{adminText("Gender")}</TableHead>
                <TableHead>{adminText("Governorate")}</TableHead>
                <TableHead>{adminText("Identity Status")}</TableHead>
                <TableHead>{adminText("Account")}</TableHead>
                <TableHead>{adminText("Created")}</TableHead>
                <TableHead className="w-24">{adminText("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    {hasFilters ? adminText("No patients match your search or filters.") : adminText("No patients found.")}
                  </TableCell>
                </TableRow>
              ) : (
                patients.map((patient) => (
                  <TableRow key={patient.id}>
                    <TableCell className="font-medium"><div className="flex items-center gap-2"><IdentityAvatar name={patient.fullName} photoUrl={patient.photoUrl}/>
                      {patient.fullName ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="block max-w-[220px] truncate" tabIndex={0}>
                              {patient.fullName}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{patient.fullName}</TooltipContent>
                        </Tooltip>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </div></TableCell>
                    <TableCell className="font-mono text-sm">
                      {patient.user?.phoneMasked ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="block max-w-[160px] truncate" tabIndex={0}>
                              {patient.user.phoneMasked}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>{patient.user.phoneMasked}</TooltipContent>
                        </Tooltip>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>{adminText(getGenderLabel(patient.gender))}</TableCell>
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-1">
                        <MapPin className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                        {patient.governorate ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="block max-w-[180px] truncate" tabIndex={0}>
                                {patient.governorate}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>{patient.governorate}</TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getIdentityStatusBadgeClass(patient.identityStatus)}>
                        {adminText(patient.identityStatus.charAt(0).toUpperCase() + patient.identityStatus.slice(1))}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {patient.user ? (
                        <Badge variant={patient.user.isActive ? 'default' : 'secondary'}>
                          {patient.user.isActive ? adminText("Active") : adminText("Inactive")}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">{adminText("No account")}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <Calendar className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                        {formatDateOnly(patient.createdAt)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onRowClick?.(patient)}
                        aria-label={adminText("View {p0} details", {p0: String(patient.fullName || 'patient')})}
                      >
                        <Eye className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />{adminText("View")}</Button>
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
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={onPageChange}
              showFirstLast
              showPrevNext
              ariaLabel="Patients pagination"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
