import { formatDateTime, formatDateOnly } from '@/lib/format'
/**
 * src/features/patients/components/PatientDetail.tsx
 * ------------------------------------------------------------------
 * Detailed view for a patient with verifications history.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { AlertCircle, MapPin } from 'lucide-react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

import { queryErrorMessage } from '@/lib/queryError';
import type { PatientDetail } from '../types';
import { getIdentityStatusBadgeClass, getGenderLabel, getVerificationStatusBadgeClass } from '../hooks/usePatients';

interface PatientDetailProps {
  patient: PatientDetail | null;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

export function PatientDetail({ patient, isLoading, error, onRetry }: PatientDetailProps) {
  const { text: adminText } = useAdminTextLocale()

  const [activeTab, setActiveTab] = useState<'overview' | 'verifications'>('overview');
  const [nowMs] = useState(() => Date.now());

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center" role="alert">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <div>
            <h2 className="text-lg font-semibold">{adminText("Unable to load patient")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {queryErrorMessage(error, 'Failed to load patient')}
            </p>
          </div>
          <Button variant="outline" onClick={onRetry}>{adminText("Retry")}</Button>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card aria-busy="true" aria-label={adminText("Loading patient details")}>
        <CardContent className="space-y-4 p-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-48 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!patient) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">{adminText("Patient not found.")}</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="break-words text-2xl font-bold">{patient.fullName || adminText("Unknown")}</h2>
          <p className="text-muted-foreground mt-1 break-words">
            {patient.gender ? `${getGenderLabel(patient.gender)}, ` : ''}
            {patient.dateOfBirth ? adminText("{p0} ({p1} years)", {p0: String(formatDateOnly(patient.dateOfBirth)), p1: String(Math.floor((nowMs - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000)))}) : adminText("Date of birth unknown")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className={getIdentityStatusBadgeClass(patient.identityStatus)}>
            {adminText(patient.identityStatus.charAt(0).toUpperCase() + patient.identityStatus.slice(1))}
          </Badge>
          {patient.user && (
            <Badge variant={patient.user.isActive ? 'default' : 'secondary'}>
              {patient.user.isActive ? adminText("Active Account") : adminText("Inactive Account")}
            </Badge>
          )}
        </div>
      </div>

      <hr className="border-border" />

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'overview' | 'verifications')} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="overview">{adminText("Overview")}</TabsTrigger>
          <TabsTrigger value="verifications">{adminText("Verifications (")}{patient.verifications.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("Gender")}</CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 break-words">{adminText(getGenderLabel(patient.gender))}</CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("Governorate")}</CardTitle>
              </CardHeader>
              <CardContent className="min-w-0">
                <div className="flex items-start gap-1.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 break-words">{patient.governorate || '—'}</span>
                </div>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("Area")}</CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 break-words">{patient.location.area || '—'}</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{adminText("Account Status")}</CardTitle>
              </CardHeader>
              <CardContent>
                {patient.user ? (
                  <Badge variant={patient.user.isActive ? 'default' : 'secondary'}>
                    {patient.user.isActive ? adminText("Active") : adminText("Inactive")}
                  </Badge>
                ) : (
                  <span className="text-muted-foreground">{adminText("No account")}</span>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{adminText("Account Details")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1">
                  <Label className="text-sm font-medium text-muted-foreground">{adminText("Date of Birth")}</Label>
                  <p className="break-words text-sm">{patient.dateOfBirth ? formatDateOnly(patient.dateOfBirth) : '—'}</p>
                </div>
                <div className="min-w-0 space-y-1">
                  <Label className="text-sm font-medium text-muted-foreground">{adminText("Identity Status")}</Label>
                  <Badge className={getIdentityStatusBadgeClass(patient.identityStatus)}>
                    {adminText(patient.identityStatus.charAt(0).toUpperCase() + patient.identityStatus.slice(1))}
                  </Badge>
                </div>
                <div className="min-w-0 space-y-1">
                  <Label className="text-sm font-medium text-muted-foreground">{adminText("Phone")}</Label>
                  <p className="break-words text-sm">{patient.user?.phoneMasked || '—'}</p>
                </div>
                <div className="min-w-0 space-y-1">
                  <Label className="text-sm font-medium text-muted-foreground">{adminText("Account Active")}</Label>
                  <p className="break-words text-sm">{patient.user ? (patient.user.isActive ? adminText("Yes") : adminText("No")) : '—'}</p>
                </div>
                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label className="text-sm font-medium text-muted-foreground">{adminText("Location")}</Label>
                  <p className="break-words text-sm">
                    {patient.location.governorate || '—'}
                    {patient.location.area && `, ${patient.location.area}`}
                  </p>
                </div>
                <div className="min-w-0 space-y-1 sm:col-span-2">
                  <Label className="text-sm font-medium text-muted-foreground">{adminText("Created")}</Label>
                  <p className="break-words text-sm">{formatDateTime(patient.createdAt)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="verifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{adminText("Identity Verifications")}</CardTitle>
            </CardHeader>
            <CardContent>
              {patient.verifications.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">{adminText("No verification submissions")}</p>
              ) : (
                <div className="space-y-4">
                  {patient.verifications.map((verification) => (
                    <div
                      key={verification.id}
                      className="p-4 border rounded-lg hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 flex-wrap items-center gap-3">
                          <Badge className={getVerificationStatusBadgeClass(verification.status)}>
                            {adminText(verification.status.charAt(0).toUpperCase() + verification.status.slice(1))}
                          </Badge>
                          <div className="min-w-0 break-words text-sm text-muted-foreground">{adminText("Submitted:") + " "}{formatDateTime(verification.createdAt)}
                          </div>
                        </div>
                        <div className="flex min-w-0 flex-wrap items-center gap-2 break-words text-sm text-muted-foreground">
                          {verification.reviewedAt && (
                            <>{adminText("Reviewed:") + " "}{formatDateTime(verification.reviewedAt)}
                              {verification.reviewedBy && ` by ${verification.reviewedBy.name}`}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

