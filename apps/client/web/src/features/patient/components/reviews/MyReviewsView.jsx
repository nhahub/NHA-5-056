'use client';

import { CalendarDays, MessageSquareText, Star } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { useMyReviews } from '@/features/patient-profile/hooks/usePatientProfile';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES, bookingRoute } from '../../constants/routes';
import { patientTokens } from '../../styles/patient-tokens';
import { ErrorNote, Skeleton } from '../common/states';

const VISIBILITY_TONE = {
  published: 'bg-status-success-bg text-status-success',
  hidden: 'bg-status-warning-bg text-status-warning',
  rejected: 'bg-status-error-bg text-status-error',
};

function Stars({ value, label }) {
  return (
    <span role="img" aria-label={label} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={cn('size-4', n <= value ? 'fill-current text-status-warning' : tokens.textMuted)}
          strokeWidth={1.75}
        />
      ))}
    </span>
  );
}

/** The reviews this patient wrote after completed visits, newest first, with whether each one is published */
export function MyReviewsView() {
  const t = useTranslations('patient.myReviews');
  const tr = useTranslations('common.feedback');
  const locale = useLocale();
  const format = useFormatter();
  const [page, setPage] = useState(1);
  const query = useMyReviews(page);
  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className={cn('flex flex-col gap-5 rounded-3xl p-4 sm:p-5', patientTokens.mainCard)}>
      <header>
        <h1 className={cn('text-2xl leading-8 font-semibold', tokens.text)}>{t('title')}</h1>
        <p className={cn('text-sm', tokens.textSecondary)}>{t('hint')}</p>
      </header>

      {query.isPending ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((key) => <Skeleton key={key} className="h-28 rounded-2xl" />)}
        </div>
      ) : query.isError ? (
        <ErrorNote onRetry={query.refetch} />
      ) : !data.reviews.length ? (
        <div className={cn('flex flex-col items-center gap-3 rounded-2xl px-6 py-10 text-center', patientTokens.panel)}>
          <span className={cn('flex size-11 items-center justify-center rounded-xl', patientTokens.toneBrand)}>
            <MessageSquareText aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </span>
          <p className={cn('max-w-[46ch] text-sm', tokens.textSecondary)}>{t('empty')}</p>
          <Link href={PATIENT_ROUTES.bookings} className={buttonVariants({ variant: 'ink', size: 'md' })}>
            {t('emptyCta')}
          </Link>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {data.reviews.map((review) => (
              <li key={review.id} className={cn('rounded-2xl p-4', patientTokens.panel)}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <ProviderAvatar name={review.provider?.fullName ?? ''} photoUrl={review.provider?.photoUrl ?? null} size={44} />
                    <div className="min-w-0">
                      <p className={cn('truncate font-semibold', tokens.text)}>{review.provider?.fullName ?? '—'}</p>
                      {review.service ? (
                        <p className={cn('truncate text-sm', tokens.textSecondary)}>{pickLocalized(review.service.nameAr, review.service.nameEn, locale)}</p>
                      ) : null}
                    </div>
                  </div>
                  <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', VISIBILITY_TONE[review.visibility] ?? VISIBILITY_TONE.published)}>
                    {t(`visibility.${review.visibility in VISIBILITY_TONE ? review.visibility : 'published'}`)}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Stars value={review.stars} label={tr('starCount', { count: review.stars })} />
                  {review.scheduledAt ? (
                    <span className={cn('inline-flex items-center gap-1.5 text-xs', tokens.textMuted)}>
                      <CalendarDays aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                      {t('visitOn', { date: review.scheduledAt })}
                    </span>
                  ) : null}
                  {review.createdAt ? (
                    <time dateTime={review.createdAt.toISOString()} className={cn('text-xs', tokens.textMuted)}>
                      {t('writtenOn', { date: review.createdAt })}
                    </time>
                  ) : null}
                </div>
                {review.comment ? <p className={cn('mt-2 text-sm leading-6 whitespace-pre-line', tokens.text)}>{review.comment}</p> : null}
                {review.bookingId ? (
                  <Link href={bookingRoute(review.bookingId)} className={cn('mt-2 inline-block text-sm font-semibold', tokens.inkLink)}>
                    {t('openBooking')}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
          {pages > 1 ? (
            <nav aria-label={t('title')} className="flex items-center justify-between gap-3">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                {t('previous')}
              </Button>
              <span className={cn('text-sm tabular-nums', tokens.textMuted)}>{t('page', { page, pages: format.number(pages) })}</span>
              <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>
                {t('next')}
              </Button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
