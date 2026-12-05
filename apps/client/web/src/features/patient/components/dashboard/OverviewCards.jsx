'use client';

import { ArrowUpRight, CalendarDays, FileText, MessageSquare, UserRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { formatDate } from '@/features/provider/lib/format';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '../../constants/routes';
import { useMyBookings, useMyRequests, useUnreadMessages } from '../../hooks/usePatientData';
import { useNow } from '../../hooks/useNow';
import { countNewOffers, countOpenRequests, upcomingVisits } from '../../lib/dashboard';
import { patientTokens } from '../../styles/patient-tokens';
import { Skeleton } from '../common/states';

/** The four summary cards: open requests, new offers, upcoming visit, unread messages. */
export function OverviewCards() {
  const t = useTranslations('patient.overview');
  const locale = useLocale();
  const now = useNow();
  const requests = useMyRequests();
  const bookings = useMyBookings();
  const messages = useUnreadMessages();

  const upcoming = upcomingVisits(bookings.data, now);
  const nextVisit = upcoming[0] ?? null;

  const cards = [
    {
      key: 'openRequests',
      href: PATIENT_ROUTES.requests,
      icon: FileText,
      tone: patientTokens.toneBrand,
      query: requests,
      sub: () => t('openRequests.sub', { count: countOpenRequests(requests.data) }),
    },
    {
      key: 'newOffers',
      href: PATIENT_ROUTES.requests,
      icon: UserRound,
      tone: patientTokens.toneCoral,
      query: requests,
      sub: () => t('newOffers.sub', { count: countNewOffers(requests.data) }),
    },
    {
      key: 'upcomingVisits',
      href: PATIENT_ROUTES.bookings,
      icon: CalendarDays,
      tone: patientTokens.toneBrand,
      query: bookings,
      sub: () =>
        nextVisit
          ? t('upcomingVisits.next', {
              date: formatDate(nextVisit.scheduledAt, locale, { day: '2-digit', month: 'short' }),
            })
          : t('upcomingVisits.none'),
    },
    {
      key: 'unreadMessages',
      href: PATIENT_ROUTES.messages,
      icon: MessageSquare,
      tone: patientTokens.toneBrand,
      query: messages,
      sub: () => t('unreadMessages.sub', { count: messages.data ?? 0 }),
    },
  ];

  return (
    <section
      aria-label={t('label')}
      className="pt-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map(({ key, href, icon: Icon, tone, query, sub }) => (
        <Link
          key={key}
          href={href}
          className={cn(
            'group flex items-center justify-between gap-3 rounded-2xl p-3.5 transition-all duration-300 hover:-translate-y-0.5',
            patientTokens.statCard,
            tokens.focusRing,
          )}
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-xl', tone)}>
              <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block text-sm leading-5 font-semibold">{t(`${key}.title`)}</span>
              <span className={cn('mt-0.5 block font-mono text-xs leading-4 font-medium', tokens.textMuted)}>
                {query.isPending ? (
                  <Skeleton className="h-4 w-24" />
                ) : query.isError ? (
                  t('unavailable')
                ) : (
                  sub()
                )}
              </span>
            </span>
          </span>
          <ArrowUpRight
            aria-hidden="true"
            className={cn(
              'size-4 shrink-0 transition-colors rtl:-scale-x-100',
              tokens.textMuted,
              'group-hover:text-primary',
            )}
          />
        </Link>
      ))}
    </section>
  );
}
