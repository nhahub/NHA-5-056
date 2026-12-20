/**
 * src/features/services/components/ServiceCatalogDetail.tsx
 * ------------------------------------------------------------------
 * Detailed view for a service catalog item (v3): overview, requirements,
 * assessment configuration, pricing/booking and geographic coverage.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
import { publicationReason } from '../catalogPublication';


import { useState } from 'react';
import {
  CheckCircle,
  XCircle,
  X,
  Edit,
  Send,
  Archive,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { getCatalogStatusBadgeClass, getCatalogStatusLabel, type ServiceCatalogItem } from '../hooks/useServices';
import { ServiceStatusBadge } from './ServiceStatusBadge';
import { AdditionalRequirementsList } from './AdditionalRequirementsList';
import { getCatalogStatusIcon } from './serviceStatusIcons';
import type { ServiceActionResult } from '../types';

interface ServiceCatalogDetailProps {
  item: ServiceCatalogItem | null;
  onClose: () => void;
  onEdit?: (item: ServiceCatalogItem) => void;
  onPublish?: (id: string) => Promise<ServiceActionResult>;
  onActivate?: (id: string) => Promise<ServiceActionResult>;
  onDeactivate?: (id: string) => Promise<ServiceActionResult>;
  onArchive?: (id: string) => Promise<ServiceActionResult>;
}

type ConfirmAction = 'publish' | 'activate' | 'deactivate' | 'archive' | null;

const DELIVERY_LABEL: Record<string, string> = {
  home_visit: 'Home visit',
  clinic: 'Clinic',
  online: 'Online',
};

const UNIT_LABEL: Record<string, string> = {
  visit: 'per visit',
  session: 'per session',
  hour: 'per hour',
};

/** Reads an optional string list and renders it as badges, or a muted dash. */
function BadgeList({ values }: { values?: string[] }) {
  const { text: adminText } = useAdminTextLocale()

  if (!values || values.length === 0) return <span className="text-sm text-muted-foreground">{adminText("Not set")}</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {values.map((value, index) => (
        <Badge key={`${value}-${index}`} variant="outline">{value}</Badge>
      ))}
    </div>
  );
}

export function ServiceCatalogDetail({
  item,
  onClose,
  onEdit,
  onPublish,
  onActivate,
  onDeactivate,
  onArchive,
}: ServiceCatalogDetailProps) {
  const { text: adminText, t } = useAdminTextLocale()

  const [activeTab, setActiveTab] = useState<'overview' | 'requirements' | 'assessment' | 'pricing' | 'coverage'>('overview');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  if (!item) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">{adminText("Select a service to view details")}</p>
      </div>
    );
  }

  const handleAction = async (action: Exclude<ConfirmAction, null>) => {
    const handlers: Record<Exclude<ConfirmAction, null>, ((id: string) => Promise<ServiceActionResult>) | undefined> = {
      publish: onPublish,
      activate: onActivate,
      deactivate: onDeactivate,
      archive: onArchive,
    };
    const messages: Record<Exclude<ConfirmAction, null>, string> = {
      publish: 'Service published',
      activate: 'Service activated',
      deactivate: 'Service deactivated',
      archive: 'Service archived',
    };
    const handler = handlers[action];
    if (!handler) {
      setConfirmAction(null);
      return;
    }
    const result = await handler(item.id);
    if (result.success) {
      toast.success(messages[action]);
      onClose();
    } else {
      toast.error(result.error ?? `Failed to ${action} service`);
    }
    setConfirmAction(null);
  };

  const assessmentType = item.assessment?.required ? (item.assessment.defaultType ?? 'practical') : 'none';

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-card">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={onClose} aria-label={adminText("Close details")}>
              <X className="h-4 w-4" />
            </Button>
            <div>
              <h2 className="text-2xl font-bold">{item.nameEn}</h2>
              <p className="text-muted-foreground" dir="rtl">{item.nameAr}</p>
            </div>
            <ServiceStatusBadge
              label={getCatalogStatusLabel(item.status)}
              className={getCatalogStatusBadgeClass(item.status)}
              icon={getCatalogStatusIcon(item.status)}
              hint={item.isActive ? adminText("Enabled for providers") : adminText("Disabled for providers")}
            />
            {!item.isActive && item.status === 'published' && (
              <Badge variant="outline" className="text-xs">{adminText("Inactive")}</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1 font-mono">{adminText("Code:") + " "}{item.code}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onEdit && (
            <Button variant="outline" onClick={() => onEdit(item)}>
              <Edit className="mr-2 h-4 w-4" />{adminText("Edit")}</Button>
          )}
          {item.status === 'draft' && onPublish && (
            <Button onClick={() => setConfirmAction('publish')}>
              <Send className="mr-2 h-4 w-4" />{adminText("Publish")}</Button>
          )}
          {item.status === 'published' && !item.isActive && onActivate && (
            <Button onClick={() => setConfirmAction('activate')}>
              <CheckCircle className="mr-2 h-4 w-4" />{adminText("Activate")}</Button>
          )}
          {item.status === 'published' && item.isActive && onDeactivate && (
            <Button variant="outline" onClick={() => setConfirmAction('deactivate')}>
              <XCircle className="mr-2 h-4 w-4" />{adminText("Deactivate")}</Button>
          )}
          {item.status !== 'archived' && onArchive && (
            <Button variant="destructive" onClick={() => setConfirmAction('archive')}>
              <Archive className="mr-2 h-4 w-4" />{adminText("Archive")}</Button>
          )}
        </div>
      </div>

      {item.status === 'published' && (!item.isLive || item.visibility === 'unlisted') && (
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          {!item.isActive ? t('Published but inactive: not visible to clients.', 'منشورة لكنها غير نشطة: لا تظهر للمستخدمين.') : !item.isLive ? t('Published with a future release date. It will become visible when the date is reached.', 'منشورة بتاريخ إتاحة مستقبلي، وستظهر عند حلول الموعد.') : t('Unlisted: available by direct link, not in the public service list.', 'غير مدرجة: متاحة عبر الرابط المباشر وليست في قائمة الخدمات العامة.')}
        </p>
      )}
      {/* Publish blockers */}
      {item.status === 'draft' && item.publishProblems && item.publishProblems.length > 0 && (
        <div className="flex gap-3 rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">{adminText("Not ready to publish")}</p>
            <ul className="mt-1 list-disc list-inside space-y-0.5">
              {item.publishProblems.map((problem) => (
                <li key={problem}>{publicationReason(problem)}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as typeof activeTab)}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">{adminText("Overview")}</TabsTrigger>
          <TabsTrigger value="requirements">{adminText("Requirements")}</TabsTrigger>
          <TabsTrigger value="assessment">{adminText("Assessment")}</TabsTrigger>
          <TabsTrigger value="pricing">{adminText("Pricing")}</TabsTrigger>
          <TabsTrigger value="coverage">{adminText("Coverage")}</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{adminText("Basic Information")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Category")}</Label>
                  <p>{item.category ? `${item.category.nameEn} (${item.category.code})` : adminText("Not set")}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Short Description")}</Label>
                  <p>{item.shortDescriptionEn || item.shortDescriptionAr || adminText("Not set")}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Description")}</Label>
                  <p className="whitespace-pre-line">{item.descriptionEn || item.descriptionAr || adminText("Not set")}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Visibility")}</Label>
                  <p>{item.visibility === 'unlisted' ? adminText("Unlisted") : adminText("Public")}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Featured")}</Label>
                  <p>{item.isFeatured ? adminText("Yes") : adminText("No")}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{adminText("Provider Types")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {item.professions.length === 0 ? (
                    <p className="text-muted-foreground text-sm">{adminText("No provider types assigned")}</p>
                  ) : (
                    item.professions.map((p, index) => (
                      <Badge key={p.id || `profession-${index}`} variant="outline" className="text-sm">
                        {p.nameEn} ({p.code})
                      </Badge>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{adminText("Adoption")}</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Approved Providers")}</Label>
                  <p className="text-2xl font-bold">{item.approvedProvidersCount}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Open Applications")}</Label>
                  <p className="text-2xl font-bold">{item.openApplicationsCount}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{adminText("Timeline")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Created")}</Label>
                  <p>{new Date(item.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Updated")}</Label>
                  <p>{new Date(item.updatedAt).toLocaleString()}</p>
                </div>
                {item.publishAt && (
                  <div>
                    <Label className="text-xs text-muted-foreground">{adminText("Publish At")}</Label>
                    <p>{new Date(item.publishAt).toLocaleString()}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Requirements */}
        <TabsContent value="requirements" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{adminText("Requirements")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Minimum Experience")}</Label>
                  <p className="text-2xl font-bold">
                    {item.requirementsDetail?.experienceYears != null ? adminText("{p0} yrs", {p0: String(item.requirementsDetail.experienceYears)}) : adminText("Not set")}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Minimum Rating")}</Label>
                  <p className="text-2xl font-bold">{item.eligibility?.minRating ?? adminText("Not set")}</p>
                </div>
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">{adminText("Qualifications")}</Label>
                <div className="mt-1"><BadgeList values={item.requirementsDetail?.qualifications} /></div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{adminText("Skills")}</Label>
                <div className="mt-1"><BadgeList values={item.requirementsDetail?.skills} /></div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{adminText("Certificates")}</Label>
                <div className="mt-1"><BadgeList values={item.requirementsDetail?.certificates} /></div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{adminText("Additional Requirements")}</Label>
                <div className="mt-1"><AdditionalRequirementsList value={item.requirementsDetail?.additional} /></div>
              </div>
              {item.requirements && item.requirements.length > 0 && (
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Legacy Requirements")}</Label>
                  <div className="mt-1"><BadgeList values={item.requirements} /></div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{adminText("Required Documents")}</CardTitle>
            </CardHeader>
            <CardContent>
              {item.requirementsDetail?.documents && item.requirementsDetail.documents.length > 0 ? (
                <ul className="space-y-2">
                  {item.requirementsDetail.documents.map((doc, index) => (
                    <li
                      key={`${doc.key}-${index}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{doc.nameEn}</p>
                        <p className="text-xs text-muted-foreground" dir="rtl">{doc.nameAr}</p>
                        {doc.description ? <p className="text-xs text-muted-foreground">{doc.description}</p> : null}
                      </div>
                      {doc.required && <Badge variant="default" className="text-xs">{adminText("Required")}</Badge>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-center py-6">{adminText("No document requirements defined")}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Assessment */}
        <TabsContent value="assessment" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{adminText("Assessment Configuration")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Assessment Required")}</Label>
                  <Badge variant={item.assessment?.required ? 'default' : 'outline'}>
                    {item.assessment?.required ? adminText("Yes") : adminText("No")}
                  </Badge>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Default Method")}</Label>
                  <p className="font-medium">
                    {assessmentType === 'none'
                      ? adminText("None")
                      : assessmentType === 'online'
                        ? adminText("Online exam")
                        : adminText("Practical exam")}
                  </p>
                </div>
              </div>

              {assessmentType === 'online' && (
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Linked Online Exam")}</Label>
                  {item.onlineExam ? (
                    <div className="mt-1 rounded-lg border border-border bg-muted/30 p-3">
                      <p className="font-medium">{item.onlineExam.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.onlineExam.questionsCount}{" " + adminText("questions ·") + " "}{item.onlineExam.durationMinutes}{" " + adminText("min · pass")}{' '}
                        {item.onlineExam.passingScore} · {adminText(item.onlineExam.status)}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{adminText("Not linked")}</p>
                  )}
                </div>
              )}

              <div>
                <Label className="text-xs text-muted-foreground">{adminText("Required Skills")}</Label>
                <div className="mt-1"><BadgeList values={item.assessment?.requiredSkills} /></div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{adminText("Assessment Criteria")}</Label>
                <div className="mt-1"><BadgeList values={item.assessment?.criteria} /></div>
              </div>
            </CardContent>
          </Card>

          {assessmentType === 'practical' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{adminText("Practical Exam Checklist")}</CardTitle>
              </CardHeader>
              <CardContent>
                {item.practicalChecklist && item.practicalChecklist.length > 0 ? (
                  <ul className="space-y-2">
                    {item.practicalChecklist.map((entry, index) => (
                      <li key={`${entry}-${index}`} className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3">
                        <CheckCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span className="flex-1">{entry}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-center py-6">{adminText("No checklist items defined")}</p>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Pricing */}
        <TabsContent value="pricing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{adminText("Pricing & Booking")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Minimum Price")}</Label>
                  <p className="text-2xl font-bold">{item.minPrice > 0 ? adminText("{p0} EGP", {p0: String(item.minPrice.toLocaleString())}) : adminText("Not set")}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Billing Unit")}</Label>
                  <p className="font-medium">{item.pricing?.unit ? UNIT_LABEL[item.pricing.unit] ?? item.pricing.unit : adminText("Not set")}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Delivery Type")}</Label>
                  <p className="font-medium">
                    {item.pricing?.deliveryType ? DELIVERY_LABEL[item.pricing.deliveryType] ?? item.pricing.deliveryType : adminText("Not set")}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Estimated Duration")}</Label>
                  <p className="font-medium">
                    {item.pricing?.estimatedDurationMinutes ? adminText("{p0} min", {p0: String(item.pricing.estimatedDurationMinutes)}) : adminText("Not set")}
                  </p>
                </div>
              </div>

              {item.priceReference && (item.priceReference.min != null || item.priceReference.max != null) && (
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Price Range (legacy)")}</Label>
                  <p className="font-medium">
                    {item.priceReference.min?.toLocaleString() ?? 0} – {item.priceReference.max?.toLocaleString() ?? 0}{" " + adminText("EGP")}</p>
                </div>
              )}

              {item.durationOptions && item.durationOptions.length > 0 && (
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Duration Options (minutes)")}</Label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {item.durationOptions.map((minutes, index) => (
                      <Badge key={`${minutes}-${index}`} variant="outline">{minutes}{" " + adminText("min")}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {(item.pricing?.bookingInstructionsEn || item.pricing?.bookingInstructionsAr) && (
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Booking Instructions")}</Label>
                  <p className="whitespace-pre-line text-sm">
                    {item.pricing.bookingInstructionsEn || item.pricing.bookingInstructionsAr}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Coverage */}
        <TabsContent value="coverage" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{adminText("Geographic Coverage")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-xs text-muted-foreground">{adminText("Governorates")}</Label>
                {item.coverage?.governorates && item.coverage.governorates.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-2">
                    {item.coverage.governorates.map((governorate) => (
                      <Badge key={governorate} variant="outline">{governorate}</Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{adminText("All governorates")}</p>
                )}
              </div>
              {(item.coverage?.notesEn || item.coverage?.notesAr) && (
                <div>
                  <Label className="text-xs text-muted-foreground">{adminText("Notes")}</Label>
                  <p className="whitespace-pre-line text-sm">{item.coverage.notesEn || item.coverage.notesAr}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Confirmation Dialogs */}
      <Dialog open={confirmAction !== null} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmAction === 'publish' && adminText("Publish Service")}
              {confirmAction === 'activate' && adminText("Activate Service")}
              {confirmAction === 'deactivate' && adminText("Deactivate Service")}
              {confirmAction === 'archive' && adminText("Archive Service")}
            </DialogTitle>
          </DialogHeader>
          <p>
            {confirmAction === 'publish' && <>{adminText("Publish &ldquo;")}<strong>{item.nameEn}</strong>{adminText("&rdquo; so providers can apply?")}</>}
            {confirmAction === 'activate' && <>{adminText("Enable &ldquo;")}<strong>{item.nameEn}</strong>{adminText("&rdquo; for providers?")}</>}
            {confirmAction === 'deactivate' && <>{adminText("Disable &ldquo;")}<strong>{item.nameEn}</strong>{adminText("&rdquo; for providers?")}</>}
            {confirmAction === 'archive' && <>{adminText("Archive &ldquo;")}<strong>{item.nameEn}</strong>{adminText("&rdquo;? It will no longer be available.")}</>}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>{adminText("Cancel")}</Button>
            <Button
              variant={confirmAction === 'archive' ? 'destructive' : 'default'}
              onClick={() => confirmAction && handleAction(confirmAction)}
            >{adminText("Confirm")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
