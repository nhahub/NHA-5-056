'use client';

import { RatingDistribution } from '@/features/feedback/Feedback';
import { Star } from 'lucide-react';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '../common/EmptyState';
import { useProviderReviews } from '@/features/providers/hooks/useProviders';
import { cn } from '@/lib/utils/cn';

const PAGE_SIZE = 5;

/**
 * Displays paginated real reviews and ratings for a provider.
 * Data comes from GET /api/providers/:id/reviews endpoint.
 * No mock data - only displays reviews actually in the database.
 */
export function RatingsSection({ providerId }) {
  const t = useTranslations('patient.discovery');
  const tf=useTranslations('common.feedback');
  const locale = useLocale();
  const [page, setPage] = useState(1);

  const reviewsQuery = useProviderReviews(providerId, {
    page,
    limit: PAGE_SIZE,
  });

  const reviews = reviewsQuery.data?.reviews ?? [];
  const ratingAvg = reviewsQuery.data?.ratingAvg ?? 0;
  const ratingCount = reviewsQuery.data?.ratingCount ?? 0;
  const total = reviewsQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  if (reviewsQuery.isLoading) {
    return (
      <section className="rounded-2xl border p-6" style={{ borderColor: 'var(--color-line)' }}>
        <div className="space-y-4">
          <div className="h-20 w-full animate-pulse rounded bg-line/40" />
          <div className="h-32 w-full animate-pulse rounded bg-line/40" />
        </div>
      </section>
    );
  }

  if (reviewsQuery.isError) {
    return (
      <Alert tone="error" title={t('reviewsError')}>
        <Button variant="secondary" size="sm" onClick={() => reviewsQuery.refetch()}>
          {t('retry')}
        </Button>
      </Alert>
    );
  }

  return (
    <section className="rounded-2xl border p-6" style={{ borderColor: 'var(--color-line)' }}>
      {/* Header with rating summary */}
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: 'var(--color-content)' }}>
            {t('reviews')}
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--color-content-secondary)' }}>
            {t('reviewsSubtitle')}
          </p>
        </div>

        {/* Rating average display */}
        {ratingCount > 0 ? (
          <div className="text-right">
            <div className="flex items-center justify-end gap-2">
              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      'size-5',
                      i < Math.round(ratingAvg)
                        ? 'fill-current text-primary'
                        : 'text-line/40'
                    )}
                    strokeWidth={1.75}
                  />
                ))}
              </div>
              <div>
                <p className="text-xl font-bold" style={{ color: 'var(--color-content)' }}>
                  {ratingAvg.toFixed(1)}
                </p>
                <p className="text-xs" style={{ color: 'var(--color-content-secondary)' }}>
                  {t('reviewCount',{count:ratingCount})}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </header>

      <RatingDistribution count={ratingCount} distribution={reviewsQuery.data?.distribution}/>
      {/* Reviews list or empty state */}
      {reviews.length === 0 ? (
        <EmptyState
          title={t('noReviews')}
          description={t('noReviewsBody')}
        />
      ) : (
        <>
          <div className="space-y-4">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-lg border p-4"
                style={{ borderColor: 'var(--color-line)' }}
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  {/* Stars */}
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          'size-4',
                          i < (review.stars || 0)
                            ? 'fill-current text-primary'
                            : 'text-line/40'
                        )}
                        strokeWidth={2}
                      />
                    ))}
                  </div>
                  {/* Date */}
                  <time
                    className="text-xs"
                    style={{ color: 'var(--color-content-muted)' }}
                    dateTime={review.publishedAt||review.createdAt}
                  >
                    {review.createdAt ? new Date(review.publishedAt||review.createdAt).toLocaleDateString(locale,{timeZone:'Africa/Cairo'}) : ''}
                  </time>
                </div>

                {review.verifiedBooking&&<p className="mb-2 text-xs text-content-secondary">{tf('verified')}</p>}
                {review.service&&<p className="mb-2 text-sm text-content-secondary">{(locale==='ar'?review.service.nameAr||review.service.nameEn:review.service.nameEn||review.service.nameAr)||review.service.title}</p>}
                {/* Comment - no PII shown */}
                {review.comment ? (
                  <p
                    className="text-sm leading-6"
                    style={{ color: 'var(--color-content)' }}
                  >
                    {review.comment}
                  </p>
                ) : null}
              </article>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 ? (
            <div className="mt-6 flex items-center justify-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                {t('previous')}
              </Button>
              <span className="text-sm" style={{ color: 'var(--color-content-secondary)' }}>
                {t('page',{page,totalPages})}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              >
                {t('next')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
