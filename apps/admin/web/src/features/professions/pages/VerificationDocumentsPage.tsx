/**
 * src/features/professions/pages/VerificationDocumentsPage.tsx
 * ------------------------------------------------------------------
 * Every document users upload to get verified, in one place and with the names the apps show: the two identity photos
 * a patient sends, and the list each provider type uploads. The owner and super-admins edit a provider type's list;
 * the provider app follows it right away and the admin reviews uploads under the same names.
 */

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'

import { useState } from 'react';
import { Link } from 'react-router';
import { BadgeCheck, Camera, CreditCard, FileText, Pencil, UserCheck, Users } from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccess } from '@/hooks/useAccess';
import { queryErrorMessage } from '@/lib/queryError';
import { ROUTES } from '@/routes/paths';
import { DocumentRequirementsEditor } from '../components/DocumentRequirementsEditor';
import { useProfessions } from '../hooks/useProfessions';
import type { DocumentRequirement, Profession } from '../types';

const formatLabel = (formats: string[] = []) =>
  [...new Set(formats.map((format) => (format === 'jpeg' ? 'jpg' : format)))].map((format) => format.toUpperCase()).join(', ');

function RequirementLine({ item, index }: { item: DocumentRequirement; index: number }) {
  const { t, locale } = useAdminTextLocale();
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs tabular-nums text-muted-foreground">{index + 1}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-foreground">{locale === 'ar' ? item.nameAr : item.nameEn}</span>
          {item.required === false ? (
            <Badge variant="outline" className="font-normal">{t('Optional', 'اختياري')}</Badge>
          ) : (
            <Badge variant="secondary" className="font-normal">{t('Required', 'مطلوب')}</Badge>
          )}
          {item.expiryRequired ? <Badge variant="outline" className="font-normal">{t('Expiry date', 'تاريخ الانتهاء')}</Badge> : null}
        </div>
        <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <bdi>{locale === 'ar' ? item.nameEn : item.nameAr}</bdi>
          <bdi dir="ltr">{formatLabel(item.acceptedFormats)}</bdi>
          <bdi>{t(`up to ${item.maxSizeMb || 5} MB`, `حتى ${item.maxSizeMb || 5} ميغابايت`)}</bdi>
        </p>
      </div>
    </li>
  );
}

function ProviderTypeCard({ profession, canEdit, onEdit }: { profession: Profession; canEdit: boolean; onEdit: () => void }) {
  const { t, locale } = useAdminTextLocale();
  const list = [...(profession.documentRequirements ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const required = list.filter((item) => item.required !== false).length;
  const active = profession.status ? profession.status === 'active' : profession.isActive;

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-foreground">{locale === 'ar' ? profession.nameAr : profession.nameEn}</h3>
            <Badge variant={active ? 'success' : 'outline'}>{active ? t('Active', 'نشط') : t('Not active', 'غير نشط')}</Badge>
            <Badge variant="outline" className="font-normal">
              {profession.documentRequirementsSource === 'configured' ? t('Custom list', 'قائمة مخصصة') : t('Built-in list', 'القائمة الافتراضية')}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {t(`${required} required, ${list.length - required} optional`, `${required} مطلوب، ${list.length - required} اختياري`)}
            {profession.providersCount ? (
              <span className="ms-3">{t(`${profession.providersCount} providers use this type`, `عدد مقدمي الخدمة من هذا النوع: ${profession.providersCount}`)}</span>
            ) : null}
          </p>
        </div>
        {canEdit ? (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {t('Edit documents', 'تعديل المستندات')}
          </Button>
        ) : null}
      </header>
      {list.length ? (
        <ol className="mt-3 divide-y divide-border">
          {list.map((item, index) => (
            <RequirementLine key={item.key} item={item} index={index} />
          ))}
        </ol>
      ) : (
        <p className="mt-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {t('No documents yet: providers of this type upload nothing.', 'لا توجد مستندات بعد: لن يرفع مقدمو الخدمة من هذا النوع أي ملفات.')}
        </p>
      )}
    </section>
  );
}

export function VerificationDocumentsPage() {
  const { t } = useAdminTextLocale();
  const access = useAccess();
  const canEdit = access.hasRole(['owner', 'super-admin']);
  const { professions, isLoading, error, refetch } = useProfessions('all');
  const [editing, setEditing] = useState<Profession | null>(null);

  const patientPhotos = [
    { icon: CreditCard, en: 'National ID photo', ar: 'صورة بطاقة الرقم القومي', hintEn: 'The front of the national ID, all four corners showing.', hintAr: 'الوجه الأمامي لبطاقة الرقم القومي مع ظهور أركانها الأربعة.' },
    { icon: Camera, en: 'Selfie', ar: 'صورة شخصية (سيلفي)', hintEn: 'A recent, clear photo of the face, to match the ID.', hintAr: 'صورة حديثة وواضحة للوجه لمطابقتها مع البطاقة.' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verification documents"
        description="What patients and providers upload to get verified, with the same names the apps show."
        icon={BadgeCheck}
      />

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            {t('Patients', 'المرضى')}
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link to={`${ROUTES.patients}?tab=verifications&status=pending`}>{t('Open the identity queue', 'فتح طلبات التحقق من الهوية')}</Link>
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {patientPhotos.map((item) => (
            <div key={item.en} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <item.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-medium">{t(item.en, item.ar)}</p>
                <p className="text-sm text-muted-foreground">{t(item.hintEn, item.hintAr)}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {t('Patients send both photos together from the app; you approve or reject them as one identity check.', 'يرسل المريض الصورتين معًا من التطبيق، وتتم الموافقة عليهما أو رفضهما كطلب تحقق واحد.')}
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <UserCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            {t('Providers, by type', 'مقدمو الخدمة حسب النوع')}
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link to={ROUTES.providers}>{t('Open provider applications', 'فتح طلبات مقدمي الخدمة')}</Link>
          </Button>
        </div>
        {!canEdit ? (
          <p className="text-xs text-muted-foreground">{t('Only the owner and super-admins can change these lists.', 'لا يمكن تعديل هذه القوائم إلا للمالك والمشرفين العامين.')}</p>
        ) : null}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-48 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4" role="alert">
            <p className="text-sm text-destructive">{queryErrorMessage(error, 'Failed to load provider types')}</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>{t('Try again', 'إعادة المحاولة')}</Button>
          </div>
        ) : professions.length ? (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {professions.map((profession) => (
              <ProviderTypeCard key={profession.id} profession={profession} canEdit={canEdit} onEdit={() => setEditing(profession)} />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            <FileText className="h-5 w-5" aria-hidden="true" />
            {t('No provider types yet.', 'لا توجد أنواع لمقدمي الخدمة بعد.')}
          </div>
        )}
      </section>

      {editing ? <DocumentRequirementsEditor key={editing.id} profession={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
