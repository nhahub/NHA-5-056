'use client';

import { Banknote, Clock3, PauseCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { ServiceImage } from '@/features/service-catalog/components/ServiceImage';
import { RequestOnArrival } from '@/features/service-requests/components/RequestOnArrival';
import { RequestSheet } from '@/features/service-requests/components/RequestSheet';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { formatMoney } from '../../lib/format';
import { serviceName, serviceShortDescription } from '../../lib/catalog';

/**
 * The provider's approved services as cards, each with "Request this service": the direct request goes to this
 * provider only, inside their working hours and governorates (the request sheet checks the patient first).
 */
export function ServiceRequestCards({ services, provider }) {
  const t = useTranslations('patient.discovery');
  const locale = useLocale();
  const pathname = usePathname();
  const [sheet, setSheet] = useState({ open: false, n: 0, service: null });
  const accepting = provider.isAvailable !== false;

  return (
    <>
      <ul className="mt-4 flex flex-col gap-3">
        {services.map((service) => (
          <li key={service.id} className={cn('flex flex-col gap-4 rounded-2xl border p-3 sm:flex-row sm:items-center sm:p-4', tokens.border)}>
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <ServiceImage url={service.imageUrl} className="size-16 shrink-0 rounded-xl" />
              <div className="min-w-0">
                <Link href={`/services/${service.id}`} className={cn('font-semibold hover:underline', tokens.text, tokens.focusRing)}>
                  {serviceName(service, locale)}
                </Link>
                {serviceShortDescription(service, locale) ? (
                  <p className={cn('mt-0.5 line-clamp-2 text-sm', tokens.textSecondary)}>{serviceShortDescription(service, locale)}</p>
                ) : null}
                <div className={cn('mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs', tokens.textSecondary)}>
                  {Number(service.minPrice) > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <Banknote aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                      {t('startsFrom', { amount: formatMoney(service.minPrice, locale, service.currency || 'EGP') })}
                    </span>
                  ) : null}
                  {service.estimatedDurationMinutes ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock3 aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                      {t('durationMinutes', { count: service.estimatedDurationMinutes })}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-stretch gap-1 sm:items-end">
              <Button
                variant="ink"
                size="md"
                disabled={!accepting}
                onClick={() => setSheet((current) => ({ open: true, n: current.n + 1, service }))}
              >
                {t('requestService')}
              </Button>
              {!accepting ? (
                <span className={cn('inline-flex items-center gap-1 text-xs', tokens.textMuted)}>
                  <PauseCircle aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                  {t('notAccepting')}
                </span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {sheet.service ? (
        <RequestSheet
          key={sheet.n}
          open={sheet.open}
          onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
          service={sheet.service}
          provider={provider}
          returnTo={`${pathname}?request=${sheet.service.id}`}
        />
      ) : null}
      {/* back from signing in: reopen the request the visitor started */}
      <Suspense fallback={null}>
        <RequestOnArrival services={services} provider={provider} />
      </Suspense>
    </>
  );
}
