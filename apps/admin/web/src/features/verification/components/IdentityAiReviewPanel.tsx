import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n';

export function IdentityAiReviewPanel({ review, onRefresh, refreshing, actions }: { review?: { state: string; recommendation?: string; checks?: Record<string, string> } | null; onRefresh: () => void; refreshing: boolean; actions?: ReactNode }) {
  const { t } = useAdminTextLocale();
  if (!review) return null;
  const states: Record<string, string> = {
    queued: t('Queued', 'في قائمة الانتظار'), processing: t('Processing', 'جارٍ الفحص'),
    completed: t('Preliminary checks complete', 'اكتمل الفحص الأولي'), unavailable: t('Manual review required', 'المراجعة اليدوية مطلوبة'), closed: t('Review closed', 'انتهت المراجعة'), stale: t('Evidence changed', 'تغيرت الأدلة'),
  };
  const labels = [
    ['front_quality', 'ID front quality', 'جودة وجه البطاقة'], ['back_quality', 'ID back quality', 'جودة ظهر البطاقة'],
    ['selfie_quality', 'Selfie quality', 'جودة السيلفي'], ['face_match', 'Face comparison', 'مقارنة الوجه'],
    ['anti_spoof', 'Passive spoof check', 'فحص أولي لمؤشرات التزييف'], ['ocr', 'Text extraction', 'استخراج النص'],
    ['name_match', 'Name comparison', 'مطابقة الاسم'], ['birth_match', 'Birth date comparison', 'مطابقة تاريخ الميلاد'],
    ['document_authenticity', 'Issuer authenticity', 'أصالة المستند من الجهة المصدرة'], ['active_liveness', 'Active liveness', 'التحقق النشط من الحيوية'],
  ];
  const values: Record<string, string> = { pass: t('Precheck passed', 'اجتاز الفحص الأولي'), review: t('Inspect manually', 'يحتاج مراجعة'), unavailable: t('Unavailable', 'غير متاح'), not_checked: t('Not checked', 'لم يتم الفحص') };
  return <section className="space-y-3 rounded-xl border bg-card p-4" aria-label={t('AI-assisted review', 'مراجعة بمساعدة الذكاء الاصطناعي')}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold text-foreground">{t('AI-assisted review', 'مراجعة بمساعدة الذكاء الاصطناعي')}</h3>
      <Badge variant="outline">{states[review.state] || states.unavailable}</Badge>
      <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}><RefreshCw aria-hidden="true" />{t('Refresh', 'تحديث')}</Button>
      {actions}
    </div>
    <p className="text-sm text-muted-foreground">{t('Advisory only. These checks do not establish identity, document authenticity or active liveness. Staff must inspect all evidence and decide independently.', 'نتائج استرشادية فقط. لا تثبت هذه الفحوص الهوية أو أصالة المستند أو الحيوية النشطة. يجب على الموظف مراجعة الأدلة واتخاذ القرار بشكل مستقل.')}</p>
    {review.recommendation ? <p className="text-sm font-medium">{review.recommendation === 'prechecks_passed' ? t('Prechecks passed; staff review still required.', 'اجتاز الفحوص الأولية؛ مراجعة الإدارة مطلوبة.') : review.recommendation === 'additional_review' ? t('Additional review recommended.', 'يُنصح بمراجعة إضافية.') : t('Manual review required.', 'المراجعة اليدوية مطلوبة.')}</p> : null}
    {review.state === 'completed' && review.checks ? <dl className="grid gap-2 sm:grid-cols-2">{labels.map(([key,en,ar]) => {
      const value = review.checks?.[key] ?? 'not_checked';
      return <div key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-sm"><dt>{t(en,ar)}</dt><dd><Badge variant="outline" className={value === 'review' ? 'border-amber-400 text-amber-700 dark:text-amber-300' : ''}>{values[value] || values.not_checked}</Badge></dd></div>;
    })}</dl> : null}
  </section>;
}

