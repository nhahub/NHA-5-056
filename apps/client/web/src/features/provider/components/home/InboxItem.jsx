'use client';

import { useLocale } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { formatMoney } from '../../lib/format';
import { ProviderAvatar } from '../common/ProviderAvatar';
import { WhenText } from '../common/WhenText';
import { PatientLine } from '../requests/PatientLine';
import { RequestActions } from '../requests/RequestActions';

/** One pending request in the home inbox: what, who, when, how much — and the two answers. */
export function InboxItem({ request }) {
  const locale = useLocale();
  return (
    <li className="pv-inbox-item flex gap-3 py-4 first:pt-0 last:pb-0">
      <ProviderAvatar name={request.patient.name} size={40} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className={cn('min-w-0 truncate text-sm leading-5 font-semibold', tokens.text)}>{request.service.title}</p>
          <p className={cn('shrink-0 text-sm leading-5 font-semibold tabular-nums', tokens.text)}>
            {formatMoney(request.price, locale, request.currency)}
          </p>
        </div>
        <PatientLine request={request} className={cn('mt-0.5 truncate text-sm leading-5', tokens.textSecondary)} />
        <WhenText value={request.scheduledAt} className={cn('mt-0.5 block text-sm leading-5', tokens.textSecondary)} />
        <RequestActions request={request} className="mt-3" />
      </div>
    </li>
  );
}
