/**
 * src/features/patients/components/PatientMedicalPanel.tsx
 * ------------------------------------------------------------------
 * The patient's private medical section, for staff with the 'medical' permission. It loads only when opened (every
 * read is written to the audit log) and can be marked as medically reviewed; the review holds until the patient
 * edits the section, so "reviewed" always describes exactly what is shown.
 */

import { useId, useState } from 'react';
import { AlertTriangle, BadgeCheck, Eye, FileClock, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAdminLocale } from '@/features/services/i18n';
import { formatDateTime } from '@/lib/format';
import { queryErrorMessage } from '@/lib/queryError';
import { useGetPatientMedicalQuery, useReviewPatientMedicalMutation } from '../api/endpoints';
import type { MobilityLevel, PatientMedical } from '../types';

const MOBILITY: Record<MobilityLevel, { en: string; ar: string }> = {
  independent: { en: 'Moves without help', ar: 'يتحرك دون مساعدة' },
  needs_help: { en: 'Needs some help', ar: 'يحتاج إلى بعض المساعدة' },
  wheelchair: { en: 'Uses a wheelchair', ar: 'يستخدم كرسيًا متحركًا' },
  bedridden: { en: 'Mostly in bed', ar: 'ملازم للسرير معظم الوقت' },
};

function ListRow({ label, items, none, noneText }: { label: string; items: string[]; none?: boolean; noneText?: string }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      {items.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <li key={item} dir="auto" className="max-w-full break-words rounded-full border px-2.5 py-0.5 text-sm">{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{none ? noneText : '—'}</p>
      )}
    </div>
  );
}

function TextRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 space-y-1.5 sm:col-span-2">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="whitespace-pre-line break-words text-sm"><bdi>{value || '—'}</bdi></p>
    </div>
  );
}

function MedicalContent({ medical }: { medical: PatientMedical }) {
  const { t, locale } = useAdminLocale();
  return (
    <div className="space-y-4">
      {medical.allergies.length ? (
        <div role="note" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="min-w-0 break-words">
            <span className="font-semibold">{t('Allergies', 'الحساسية')}: </span>
            <bdi>{medical.allergies.join(locale === 'ar' ? '، ' : ', ')}</bdi>
          </p>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <ListRow
          label={t('Care needed', 'الرعاية المطلوبة')}
          items={medical.careNeeds.map((need) => (locale === 'ar' ? need.nameAr : need.nameEn))}
        />
        <ListRow label={t('Allergies', 'الحساسية')} items={medical.allergies} none={medical.none.allergies} noneText={t('No known allergies', 'لا توجد حساسية معروفة')} />
        <ListRow label={t('Current medications', 'الأدوية الحالية')} items={medical.medications} none={medical.none.medications} noneText={t('Takes no medications', 'لا يتناول أدوية')} />
        <ListRow label={t('Chronic diseases', 'الأمراض المزمنة')} items={medical.chronicDiseases} none={medical.none.chronicDiseases} noneText={t('No chronic diseases', 'لا توجد أمراض مزمنة')} />
        <ListRow label={t('Medical conditions', 'الحالات الطبية')} items={medical.conditions} />
        <ListRow label={t('Previous surgeries', 'عمليات سابقة')} items={medical.surgeries} none={medical.none.surgeries} noneText={t('No surgeries', 'لا توجد عمليات سابقة')} />
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm font-medium text-muted-foreground">{t('Mobility', 'الحركة')}</p>
          <p className="text-sm">{medical.mobility.level ? t(MOBILITY[medical.mobility.level].en, MOBILITY[medical.mobility.level].ar) : '—'}</p>
          {medical.mobility.notes ? <p className="whitespace-pre-line break-words text-sm text-muted-foreground"><bdi>{medical.mobility.notes}</bdi></p> : null}
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm font-medium text-muted-foreground">{t('Shared with providers', 'المشاركة مع مقدمي الخدمة')}</p>
          <p className="text-sm">
            {medical.shareWithProviders
              ? t('Yes, during active bookings', 'نعم، خلال الحجوزات النشطة')
              : t('No, the patient keeps it private', 'لا، يحتفظ بها المريض لنفسه')}
          </p>
        </div>
        <TextRow label={t('Current health problems', 'المشاكل الصحية الحالية')} value={medical.currentProblems} />
        <TextRow label={t('Symptoms and special care needs', 'الأعراض واحتياجات الرعاية الخاصة')} value={medical.specialCareNeeds} />
        <TextRow label={t('Additional notes', 'ملاحظات إضافية')} value={medical.notes} />
      </div>
    </div>
  );
}

export function PatientMedicalPanel({ patientId }: { patientId: string }) {
  const { t } = useAdminLocale();
  const id = useId();
  const query = useGetPatientMedicalQuery(patientId, { refetchOnMountOrArgChange: true });
  const [review, { isLoading: reviewing }] = useReviewPatientMedicalMutation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [note, setNote] = useState('');
  const medical = query.data?.medical ?? null;

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await review({ id: patientId, note: note.trim() || undefined }).unwrap();
      toast.success(t('Marked as medically reviewed', 'تم تسجيلها كمراجعة طبيًا'));
      setDialogOpen(false);
      setNote('');
    } catch (error) {
      toast.error(queryErrorMessage(error, t('The review could not be saved', 'تعذر حفظ المراجعة')));
      // the content may have changed under the reviewer: show the current version
      void query.refetch();
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>{t('Medical information', 'البيانات الطبية')}</CardTitle>
          {medical ? (
            medical.source === 'reviewed' ? (
              <Badge className="gap-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t('Medically reviewed', 'تمت مراجعتها طبيًا')}
              </Badge>
            ) : (
              <Badge variant="secondary">{t('Written by the patient', 'مُدخلة من المريض')}</Badge>
            )
          ) : null}
        </div>
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {t(
            'Private. Opening this section is recorded in the audit log with your name.',
            'بيانات خاصة. يُسجَّل فتح هذا القسم باسمك في سجل التدقيق.',
          )}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : query.error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3">
            <ShieldAlert className="h-5 w-5 text-destructive" aria-hidden="true" />
            <p className="text-sm">{queryErrorMessage(query.error, t('The medical information could not be loaded', 'تعذر تحميل البيانات الطبية'))}</p>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>{t('Retry', 'إعادة المحاولة')}</Button>
          </div>
        ) : !medical ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t('The patient has not added medical information yet.', 'لم يُضف المريض بيانات طبية بعد.')}</p>
        ) : (
          <>
            <MedicalContent medical={medical} />
            <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-xs text-muted-foreground">
                {medical.updatedAt ? (
                  <p className="flex items-center gap-1.5">
                    <FileClock className="h-3.5 w-3.5" aria-hidden="true" />
                    {t('Last changed by the patient', 'آخر تعديل من المريض')}: {formatDateTime(medical.updatedAt)}
                  </p>
                ) : null}
                {medical.review ? (
                  <p>
                    {medical.review.current
                      ? t('Reviewed', 'تمت المراجعة')
                      : t('Changed since the last review on', 'عُدّلت بعد آخر مراجعة بتاريخ')}{' '}
                    {medical.review.at ? formatDateTime(medical.review.at) : ''}
                    {medical.review.byName ? ` · ${medical.review.byName}` : ''}
                    {medical.review.note ? ` · ${medical.review.note}` : ''}
                  </p>
                ) : null}
              </div>
              {medical.source !== 'reviewed' ? (
                <Button size="sm" className="gap-2" onClick={() => setDialogOpen(true)}>
                  <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                  {t('Mark as medically reviewed', 'تسجيلها كمراجعة طبيًا')}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={(open) => !reviewing && setDialogOpen(open)}>
        <DialogContent className="max-w-lg">
          <form onSubmit={submitReview} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t('Mark as medically reviewed?', 'تسجيل البيانات كمراجعة طبيًا؟')}</DialogTitle>
              <DialogDescription>
                {t(
                  'Confirm that you read the medical information as shown. Providers and the patient will see it as medically reviewed until the patient changes it.',
                  'أكّد أنك اطلعت على البيانات الطبية كما هي معروضة. سيراها مقدمو الخدمة والمريض بوصفها «تمت مراجعتها طبيًا» إلى أن يعدّلها المريض.',
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor={`${id}-note`}>{t('Note (optional)', 'ملاحظة (اختيارية)')}</Label>
              <Textarea id={`${id}-note`} rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={reviewing} onClick={() => setDialogOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
              <Button type="submit" disabled={reviewing} className="gap-2">
                {reviewing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                {t('Confirm review', 'تأكيد المراجعة')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
