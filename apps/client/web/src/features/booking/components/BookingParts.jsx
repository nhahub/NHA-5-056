'use client';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { StatusBadge } from '@/features/provider/components/common/StatusBadge';
import { ListSkeleton } from '@/features/provider/components/common/Skeletons';
import { pickLocalized } from '@/features/provider/lib/catalog';
export function useBookingText() { return useTranslations('common.booking'); }
export const cardClass = cn('rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border);
export function BookingQueryState({ query, children, empty = false }) {
  const t = useBookingText();
  if (query.isPending) return <ListSkeleton rows={2} />;
  if (query.isError) return <Alert tone="error" action={<Button size="sm" variant="secondary" onClick={() => query.refetch()}>{t('retry')}</Button>}>{query.error?.message || t('couldNotLoadData')}</Alert>;
  if (empty) return <p className={cn(cardClass, tokens.textSecondary)}>{t('nothingToShowYet')}</p>;
  return children;
}
export function BookingStatus({ status }) {
  const t = useBookingText();
  
  return <StatusBadge tone={['accepted','confirmed','assigned','completed'].includes(status) ? 'success' : ['open','sent','in_progress'].includes(status) ? 'brand' : 'neutral'}>{status ? t(`status.${status}`) : '—'}</StatusBadge>;
}
export function ServiceLabel({ service, fallback }) { const locale = useLocale(); return pickLocalized(service?.nameAr, service?.nameEn, locale) || service?.title || fallback || '—'; }
export function Appointment({ at }) { const locale = useLocale(); const date = at && new Date(at); return date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }).format(date) : '—'; }
export function Pager({ page, setPage, pagination }) { const t = useBookingText(); return <div className="flex items-center justify-between gap-2"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('previous')}</Button><span>{page} / {Math.max(1,pagination?.pages || 1)}</span><Button size="sm" variant="secondary" disabled={page >= (pagination?.pages || 1)} onClick={() => setPage(page + 1)}>{t('next')}</Button></div>; }
