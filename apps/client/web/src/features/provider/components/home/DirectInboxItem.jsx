'use client';

import { Clock3 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { timeLeft } from '@/features/booking/lib/direct.mjs';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { governorateLabel } from '../../constants/egypt-areas';
import { useNow } from '../../hooks/useNow';
import { serviceName } from '../../lib/catalog';
import { formatMoney } from '../../lib/format';
import { ProviderAvatar } from '../common/ProviderAvatar';
import { WhenText } from '../common/WhenText';

/** A direct request waiting for this provider in the home inbox: what, who, when, budget — and time left to answer. */
export function DirectInboxItem({ request }) {
  const t = useTranslations('provider.direct');
  const locale = useLocale();
  const now = useNow();
  const left = timeLeft(request.respondBy, now, locale);
  const who = [request.patient?.firstName || t('patientFallback'), request.city, request.governorate && governorateLabel(request.governorate, locale)]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="pv-inbox-item flex gap-3 py-4 first:pt-0 last:pb-0" data-testid="direct-inbox-item">
      <ProviderAvatar name={request.patient?.firstName || '?'} size={40} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className={cn('min-w-0 truncate text-sm leading-5 font-semibold', tokens.text)}>{serviceName(request.service, locale)}</p>
          {request.budget != null ? (
            <p className={cn('shrink-0 text-sm leading-5 font-semibold tabular-nums', tokens.text)}>{formatMoney(request.budget, locale, request.currency)}</p>
          ) : null}
        </div>
        <p className={cn('mt-0.5 truncate text-sm leading-5', tokens.textSecondary)}>{who}</p>
        <WhenText value={request.preferredTime?.from} className={cn('mt-0.5 block text-sm leading-5', tokens.textSecondary)} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Link href={{ pathname: PROVIDER_ROUTES.requests, query: { direct: String(request.id) } }} className={buttonVariants({ variant: 'ink', size: 'sm' })}>
            {t('review')}
          </Link>
          {left ? (
            <span className={cn('inline-flex items-center gap-1 text-xs font-medium', left.urgent ? tokens.textWarning : tokens.textMuted)}>
              <Clock3 aria-hidden="true" className="size-3.5" strokeWidth={2} />
              {t('answerIn', { relative: left.text })}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  );
}
