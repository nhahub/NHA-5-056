'use client';

import { Clock3, MessageSquareText } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { REQUEST_STATUS, STATUS_TONE } from '../../constants/statuses';
import { formatMoney } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';
import { WhenText } from '../common/WhenText';
import { PatientLine } from './PatientLine';
import { RequestActions } from './RequestActions';

/** A booking request with everything needed to decide, and the two answers while it's pending. */
export function RequestCard({ request }) {
  const t = useTranslations('provider.requests');
  const tr = useTranslations('provider.requestStatus');
  const ts = useTranslations('provider.services');
  const locale = useLocale();
  const pending = request.status === REQUEST_STATUS.PENDING;

  return (
    <li className={cn('flex flex-col gap-3 rounded-2xl border p-4 sm:p-5', tokens.surface, pending ? tokens.attentionBorder : tokens.border)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className={cn('text-base leading-6 font-semibold', tokens.text)}>{request.service.title}</h3>
          <PatientLine request={request} className={cn('mt-0.5 text-sm leading-5', tokens.textSecondary)} />
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <p className={cn('text-base leading-6 font-semibold tabular-nums', tokens.text)}>
            {formatMoney(request.price, locale, request.currency)}
          </p>
          {pending ? null : <StatusBadge tone={STATUS_TONE.request[request.status] ?? 'neutral'}>{tr(request.status)}</StatusBadge>}
        </div>
      </div>

      <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm', tokens.textSecondary)}>
        <WhenText value={request.scheduledAt} className={cn('font-medium', tokens.text)} />
        {request.service.durationMinutes ? (
          <span className="inline-flex items-center gap-1.5">
            <Clock3 aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {ts('minutes', { count: request.service.durationMinutes })}
          </span>
        ) : null}
      </div>

      {request.notes ? (
        <p className={cn('flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm leading-5', tokens.surfaceAlt, tokens.textSecondary)}>
          <MessageSquareText aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          <span>
            <span className="sr-only">{t('notes')}: </span>
            {request.notes}
          </span>
        </p>
      ) : null}

      {!pending && request.cancellationReason ? (
        <p className={cn('text-sm', tokens.textMuted)}>{t('reason', { reason: request.cancellationReason })}</p>
      ) : null}

      {pending ? <RequestActions request={request} size="md" /> : null}
    </li>
  );
}
