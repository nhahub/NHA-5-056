import { Badge } from '@/components/ui/badge';
import { useAdminLocale } from '@/features/services/i18n';
import type { DocumentAdvisory } from '@/features/providers/types';

type Translate = ReturnType<typeof useAdminLocale>['t'];
export const needsAdvisoryAttention = (review?: DocumentAdvisory | null) =>
  review?.state === 'completed' && Object.values(review.checks ?? {}).includes('review');

function stateLabel(review: DocumentAdvisory, t: Translate) {
  if (needsAdvisoryAttention(review)) return t('Inspect flagged checks', 'راجع ملاحظات الفحص');
  const labels = {
    queued: t('AI queued', 'الفحص في الانتظار'), processing: t('AI processing', 'جارٍ الفحص'),
    completed: t('Prechecks complete', 'اكتمل الفحص الأولي'), unavailable: t('Manual review', 'مراجعة يدوية'),
    stale: t('Evidence or rules changed', 'تغيرت الأدلة أو المتطلبات'),
  };
  return labels[review.state] || labels.unavailable;
}
export function DocumentAdvisoryBadge({ review }: { review?: DocumentAdvisory | null }) {
  const { t } = useAdminLocale();
  if (!review) return null;
  return <Badge variant={needsAdvisoryAttention(review) ? 'warning' : 'outline'}>{stateLabel(review,t)}</Badge>;
}
export function DocumentAdvisoryPanel({ review, suggestedLabel }: { review?: DocumentAdvisory | null; suggestedLabel?: string }) {
  const { t } = useAdminLocale();
  if (!review) return null;
  const checks = [
    ['quality','Image quality','جودة الصورة'], ['ocr','Text extraction','استخراج النص'],
    ['nameMatch','Name comparison','مطابقة الاسم'], ['classification','Document classification','تصنيف المستند'],
    ['authenticity','Issuer authenticity','أصالة المستند من الجهة المصدرة'],
  ];
  const values: Record<string,string> = { pass:t('Precheck passed','اجتاز الفحص الأولي'), review:t('Inspect manually','يحتاج مراجعة'), unavailable:t('Unavailable','غير متاح'), not_checked:t('Not checked','لم يتم الفحص') };
  return <section className="space-y-3 rounded-xl border bg-card p-4" aria-label={t('Document AI prechecks','الفحص الأولي للمستند')}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{t('Document intelligence','تحليل المستند')}</h3><DocumentAdvisoryBadge review={review}/></div>
    <p className="text-xs leading-relaxed text-muted-foreground">{t('Advisory only. Inspect the actual file and verify its issuer before deciding. No document is approved or rejected by AI.', 'نتائج استرشادية فقط. افحص المستند الفعلي وتحقق من الجهة المصدرة قبل اتخاذ القرار. الذكاء الاصطناعي لا يعتمد أو يرفض أي مستند.')}</p>
    {review.state === 'completed' && review.checks && <dl className="grid gap-2 sm:grid-cols-2">{checks.map(([key,en,ar]) => {
      const value = key === 'authenticity' ? 'not_checked' : review.checks?.[key] ?? 'not_checked';
      return <div key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"><dt>{t(en,ar)}</dt><dd><Badge variant={value === 'review' ? 'warning' : 'outline'}>{values[value] || values.not_checked}</Badge></dd></div>;
    })}</dl>}
    {review.state === 'completed' && suggestedLabel && <p className="text-xs text-muted-foreground">{t('Suggested requirement (not reassigned):','المتطلب المقترح (لم يتم تغيير التصنيف):')} <span className="font-medium text-foreground" dir="auto">{suggestedLabel}</span></p>}
  </section>;
}
