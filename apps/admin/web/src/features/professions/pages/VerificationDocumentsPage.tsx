/**
 * src/features/professions/pages/VerificationDocumentsPage.tsx
 * ------------------------------------------------------------------
 * Every document users upload to get verified, in one place and with the names the apps show: the two identity photos
 * a patient sends, and the list each provider type uploads. The owner and super-admins edit a provider type's list;
 * the provider app follows it right away and the admin reviews uploads under the same names.
 */

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'

import { useState } from 'react';
import { toast } from 'sonner';
import { Link } from 'react-router';
import { BadgeCheck, Camera, CreditCard, FileText, Pencil, UserCheck, Users, Plus, Search } from 'lucide-react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { useCreateProfessionMutation, useSetProfessionActiveMutation } from '../api';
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

function ProviderTypeCard({ profession, canEdit, onEdit, onToggle, busy }: { profession: Profession; canEdit: boolean; onEdit: () => void; onToggle: () => void; busy: boolean }) {
  const { t, locale } = useAdminTextLocale();
  const list = [...(profession.documentRequirements ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const required = list.filter((item) => item.required !== false).length;
  const active = profession.status ? profession.status === 'active' : profession.isActive;
  const readyToActivate = profession.documentRequirementsSource === 'configured' ? required > 0 : Boolean(profession.requiredDocumentTypes?.length);

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-foreground">{locale === 'ar' ? profession.nameAr : profession.nameEn}</h3>
            <Badge variant={active ? 'success' : 'outline'}>{active ? t('Active', 'نشط') : profession.status === 'draft' ? t('Draft', 'مسودة') : t('Not active', 'غير نشط')}</Badge>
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
          <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" disabled={busy} onClick={onEdit}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {t('Edit documents', 'تعديل المستندات')}
          </Button>
          <Button size="sm" variant={active ? 'outline' : 'default'} disabled={busy || (!active && !readyToActivate)} onClick={onToggle}>{active ? t('Deactivate', 'إيقاف') : t('Activate', 'تفعيل')}</Button>
          </div>
        ) : null}
      </header>
      {!active && canEdit && !readyToActivate && <p className="mt-3 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">{t('Save at least one required document before activating this provider type.', 'احفظ مستندًا مطلوبًا واحدًا على الأقل قبل تفعيل نوع مقدم الخدمة.')}</p>}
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
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ nameAr: '', nameEn: '', code: '' });
  const [createError, setCreateError] = useState<string | null>(null);
  const [deactivateConfirmation, setDeactivateConfirmation] = useState<Profession | null>(null);
  const [create, { isLoading: isCreating }] = useCreateProfessionMutation();
  const [setActive, { isLoading: isToggling }] = useSetProfessionActiveMutation();
  const visibleProfessions = professions.filter(p => `${p.nameAr} ${p.nameEn} ${p.code}`.toLowerCase().includes(search.trim().toLowerCase()));
  const submitCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canEdit || isCreating) return;
    setCreateError(null);
    try {
      const profession = await create({ nameAr: form.nameAr.trim(), nameEn: form.nameEn.trim(), code: form.code.trim().toLowerCase(), status: 'draft' }).unwrap();
      setCreating(false);
      setEditing(profession);
      toast.success(t('Draft created. Configure the required documents next.', 'تم إنشاء المسودة. حدد المستندات المطلوبة الآن.'));
    } catch (err) { setCreateError(queryErrorMessage(err, 'Failed to create provider type')); }
  };
  const applyToggle = async (profession: Profession) => {
    if (!canEdit || isToggling) return;
    const active = profession.status ? profession.status === 'active' : profession.isActive;
    try {
      await setActive({ id: profession.id, active: !active }).unwrap();
      toast.success(active ? t('Provider type deactivated', 'تم إيقاف نوع مقدم الخدمة') : t('Provider type activated', 'تم تفعيل نوع مقدم الخدمة'));
    } catch (err) { toast.error(queryErrorMessage(err, 'Failed to update provider type')); }
  };
  const toggle = (profession: Profession) => {
    if (!canEdit || isToggling) return;
    const active = profession.status ? profession.status === 'active' : profession.isActive;
    if (active) {
      setDeactivateConfirmation(profession);
      return;
    }
    void applyToggle(profession);
  };

  const patientPhotos = [
    { icon: CreditCard, en: 'National ID photo', ar: 'صورة بطاقة الرقم القومي', hintEn: 'The front of the national ID, all four corners showing.', hintAr: 'الوجه الأمامي لبطاقة الرقم القومي مع ظهور أركانها الأربعة.' },
    { icon: CreditCard, en: 'National ID back (when required)', ar: 'ظهر البطاقة (عند اشتراطه)', hintEn: 'A clear reverse-side photo when the identity feature flag requires it.', hintAr: 'صورة واضحة للوجه الخلفي عند تفعيل اشتراطه في نظام التحقق.' },
    { icon: Camera, en: 'Selfie', ar: 'صورة شخصية (سيلفي)', hintEn: 'A recent, clear photo of the face, to match the ID.', hintAr: 'صورة حديثة وواضحة للوجه لمطابقتها مع البطاقة.' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Verification documents", "مستندات التحقق")}
        description={t("What patients and providers upload to get verified, with the same names the apps show.", "إدارة أنواع مقدمي الخدمة والمستندات المطلوبة للتحقق.")}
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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
          {t('Patients submit the configured identity evidence together. Staff review the request and can ask for replacement evidence.', 'يرسل المريض مستندات الهوية المطلوبة معًا. تراجع الإدارة الطلب ويمكنها طلب إعادة رفع المستندات المحددة.')}
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <UserCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            {t('Providers, by type', 'مقدمو الخدمة حسب النوع')}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
          {canEdit && <Button size="sm" onClick={() => { setForm({ nameAr: '', nameEn: '', code: '' }); setCreateError(null); setCreating(true); }}><Plus className="me-2 h-4 w-4" aria-hidden="true"/>{t('Add provider type', 'إضافة نوع مقدم خدمة')}</Button>}
          <Button asChild variant="ghost" size="sm">
            <Link to={ROUTES.providers}>{t('Open provider applications', 'فتح طلبات مقدمي الخدمة')}</Link>
          </Button>
          </div>
        </div>
        {!canEdit ? (
          <p className="text-xs text-muted-foreground">{t('Only the owner and super-admins can change these lists.', 'لا يمكن تعديل هذه القوائم إلا للمالك والمشرفين العامين.')}</p>
        ) : null}

        <div className="relative max-w-lg"><Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true"/><Input className="ps-9" value={search} onChange={e => setSearch(e.target.value)} placeholder={t('Search provider types', 'ابحث عن نوع مقدم الخدمة')} aria-label={t('Search provider types', 'ابحث عن نوع مقدم الخدمة')}/></div>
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
        ) : visibleProfessions.length ? (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {visibleProfessions.map((profession) => (
              <ProviderTypeCard key={profession.id} profession={profession} canEdit={canEdit} busy={isToggling} onToggle={() => void toggle(profession)} onEdit={() => setEditing(profession)} />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            <FileText className="h-5 w-5" aria-hidden="true" />
            {t('No provider types yet.', 'لا توجد أنواع لمقدمي الخدمة بعد.')}
          </div>
        )}
      </section>

      <Dialog open={creating && canEdit} onOpenChange={open => { if (!isCreating) setCreating(open); }}>
        <DialogContent className="max-w-lg max-h-[92dvh] overflow-y-auto">
          <DialogHeader className="text-start pe-6"><DialogTitle>{t('Add provider type', 'إضافة نوع مقدم خدمة')}</DialogTitle><DialogDescription>{t('Create a draft, configure its documents, then activate it for registration.', 'أنشئ مسودة وحدد المستندات ثم فعّل النوع ليظهر في التسجيل.')}</DialogDescription></DialogHeader>
          <form className="space-y-4" onSubmit={submitCreate}>
            {createError && <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{createError}</p>}
            <div className="space-y-1.5"><Label htmlFor="new-prof-en">{t('English name', 'الاسم بالإنجليزية')}</Label><Input id="new-prof-en" dir="ltr" required minLength={2} maxLength={60} value={form.nameEn} onChange={e => setForm(prev => ({...prev, nameEn: e.target.value}))}/></div>
            <div className="space-y-1.5"><Label htmlFor="new-prof-ar">{t('Arabic name', 'الاسم بالعربية')}</Label><Input id="new-prof-ar" dir="rtl" required minLength={2} maxLength={60} value={form.nameAr} onChange={e => setForm(prev => ({...prev, nameAr: e.target.value}))}/></div>
            <div className="space-y-1.5"><Label htmlFor="new-prof-code">{t('Unique code', 'الرمز الفريد')}</Label><Input id="new-prof-code" dir="ltr" required minLength={3} maxLength={30} pattern="[a-z0-9_]{3,30}" placeholder="occupational_therapist" value={form.code} onChange={e => setForm(prev => ({...prev, code: e.target.value.toLowerCase()}))}/><p className="text-xs text-muted-foreground">{t('Lowercase letters, numbers and underscores. The code cannot change later.', 'حروف إنجليزية صغيرة وأرقام وشرطة سفلية. لا يمكن تعديل الرمز لاحقًا.')}</p></div>
            <DialogFooter><Button type="button" variant="outline" disabled={isCreating} onClick={() => setCreating(false)}>{t('Cancel', 'إلغاء')}</Button><Button type="submit" disabled={isCreating}>{isCreating ? t('Saving…', 'جارٍ الحفظ…') : t('Create & configure documents', 'إنشاء وتحديد المستندات')}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmationDialog
        open={Boolean(deactivateConfirmation)}
        title={t('Deactivate provider type?', 'إيقاف نوع مقدم الخدمة؟')}
        description={t('Hide this provider type from new registrations? Existing providers are not deleted.', 'إخفاء هذا النوع من التسجيلات الجديدة؟ لن يتم حذف مقدمي الخدمة الحاليين.')}
        confirmLabel={t('Deactivate', 'إيقاف')}
        cancelLabel={t('Cancel', 'إلغاء')}
        destructive
        onOpenChange={open => { if (!open) setDeactivateConfirmation(null); }}
        onConfirm={() => {
          const profession = deactivateConfirmation;
          setDeactivateConfirmation(null);
          if (profession) void applyToggle(profession);
        }}
      />
      {editing && canEdit ? <DocumentRequirementsEditor key={editing.id} profession={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
