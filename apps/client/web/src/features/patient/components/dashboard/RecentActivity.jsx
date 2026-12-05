'use client';

import { Bell, CalendarCheck2, FilePlus2, ShieldCheck, UserPlus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useMyNotifications } from '../../hooks/usePatientData';
import { useNow } from '../../hooks/useNow';
import { activityKind, recentActivity } from '../../lib/dashboard';
import { timeAgo } from '../../lib/time';
import { patientTokens } from '../../styles/patient-tokens';
import { ErrorNote, PanelHeader, Skeleton } from '../common/states';

// Icon and colour per kind of update.
const KINDS = {
  onway:   { icon: ShieldCheck,    tone: patientTokens.toneBrand },
  offer:   { icon: UserPlus,       tone: patientTokens.toneCoral },
  booking: { icon: CalendarCheck2, tone: patientTokens.toneBrand },
  request: { icon: FilePlus2,      tone: patientTokens.toneBrand },
  general: { icon: Bell,           tone: patientTokens.toneBrand },
};

/** Left panel: newest notifications, newest first. */
export function RecentActivity({ className }) {
  const t = useTranslations('patient.activity');
  const locale = useLocale();
  const now = useNow();
  const notifications = useMyNotifications();
  const items = recentActivity(notifications.data?.items);

  return (
    <section
      aria-label={t('title')}
      className={cn('flex flex-col gap-3 rounded-2xl p-5', patientTokens.panel, className)}
    >
      <PanelHeader title={t('title')} hint={t('hint')} />

      {notifications.isPending ? (
        <ul className="flex flex-col gap-4" aria-hidden="true">
          {[0, 1, 2, 3].map((row) => (
            <li key={row} className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <span className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-16" />
              </span>
            </li>
          ))}
        </ul>
      ) : notifications.isError ? (
        <ErrorNote onRetry={() => notifications.refetch()} />
      ) : items.length === 0 ? (
        <p className={cn('text-sm leading-5', tokens.textMuted)}>{t('empty')}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {items.map((item) => {
            const { icon: Icon, tone } = KINDS[activityKind(item)];
            return (
              <li key={item.id} className="pt-row -mx-2 flex items-start gap-3 rounded-xl px-2 py-1">
                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', tone)}>
                  <Icon aria-hidden="true" className="size-[15px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1 pt-0.5">
                  <span className="block text-[13px] leading-5 font-medium">{item.title || item.body}</span>
                  <span className={cn('mt-0.5 block font-mono text-xs leading-4', tokens.textMuted)}>
                    {timeAgo(item.createdAt, now, locale)}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
