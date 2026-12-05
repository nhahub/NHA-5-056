'use client';

import { AlertCircle, ArrowRight, ClipboardList, Stethoscope } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { pickLocalized } from '../../lib/catalog';
import { formatDate } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';
import { applicationStatusTone } from './status';

/** One of the provider's service applications, as a row that opens its review page. */
export function ApplicationCard({ application, className }) {
  const t = useTranslations('provider.applications');
  const locale = useLocale();

  const name = pickLocalized(application.service?.nameAr, application.service?.nameEn, locale);
  const needsAnswer = application.status === 'action_required' || application.status === 'requirements_incomplete';

  return (
    <Link
      href={`${PROVIDER_ROUTES.applications}/${application.id}`}
      className={cn(
        'group flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:p-5',
        tokens.surface,
        needsAnswer ? tokens.attentionBorder : tokens.border,
        tokens.hoverCard,
        tokens.focusRing,
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl',
            tokens.fillBrandSoft,
            tokens.textBrand,
          )}
        >
          {application.service?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={application.service.imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <Stethoscope className="size-5" strokeWidth={1.75} />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <h3 className={cn('truncate text-base leading-6 font-semibold', tokens.text)}>{name}</h3>
          <p className={cn('mt-0.5 text-xs', tokens.textSecondary)}>
            <span className="font-mono font-semibold">#{application.applicationNumber || String(application.id).slice(-6).toUpperCase()}</span>
            {' · '}
            {t('requestedOn', { date: formatDate(application.requestedAt, locale, { day: 'numeric', month: 'long', year: 'numeric' }) })}
          </p>
        </div>

        <StatusBadge tone={applicationStatusTone(application.status)}>{t(`status.${application.status}`)}</StatusBadge>
      </div>

      {needsAnswer ? (
        <p className={cn('flex items-center gap-1.5 text-sm', tokens.textWarning)}>
          <AlertCircle aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t('needsAnswer')}
        </p>
      ) : null}

      {application.assessment?.type && application.assessment.type !== 'none' ? (
        <p className={cn('flex items-center gap-1.5 text-xs', tokens.textSecondary)}>
          <ClipboardList aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t(`assessment.${application.assessment.type}`)}
          {application.assessment.status ? ` · ${t(`assessmentStatus.${application.assessment.status}`)}` : ''}
        </p>
      ) : null}

      <div className={cn('mt-auto flex items-center justify-end border-t pt-3', tokens.border)}>
        <span className={cn('inline-flex items-center gap-1 text-sm font-semibold', tokens.textBrand)}>
          {t('view')}
          <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" strokeWidth={2} />
        </span>
      </div>
    </Link>
  );
}
