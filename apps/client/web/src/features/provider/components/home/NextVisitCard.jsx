'use client';

import { ArrowLeft, CalendarClock, MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { inkLink } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { areaLabel } from '../../constants/egypt-areas';
import { visitRoute } from '../../constants/routes';
import { STATUS_TONE } from '../../constants/statuses';
import { firstName } from '../../lib/format';
import { EmptyState } from '../common/EmptyState';
import { SectionCard } from '../common/SectionCard';
import { StatusBadge } from '../common/StatusBadge';
import { WhenText } from '../common/WhenText';

export function NextVisitCard({ visit }) {
  const t = useTranslations('provider.home.nextVisit');
  const tr = useTranslations('provider.requestStatus');
  const locale = useLocale();

  return (
    <SectionCard title={t('title')} titleId="next-visit-title" as="aside">
      {visit ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <WhenText value={visit.scheduledAt} className={cn('text-base leading-6 font-semibold', tokens.text)} />
            <StatusBadge tone={STATUS_TONE.request[visit.status]}>{tr(visit.status)}</StatusBadge>
          </div>
          <p className={cn('text-sm leading-5', tokens.textSecondary)}>
            {visit.service.title} · {firstName(visit.patient.name)}
          </p>
          {visit.location.city || visit.location.governorate ? (
            <p className={cn('flex items-center gap-1.5 text-sm leading-5', tokens.textSecondary)}>
              <MapPin aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
              {areaLabel(visit.location, locale)}
            </p>
          ) : null}
          <Link href={visitRoute(visit.id)} className={cn(inkLink, 'mt-1 inline-flex items-center gap-1.5 self-start text-sm')}>
            {t('open')}
            <ArrowLeft aria-hidden="true" className="size-4 ltr:rotate-180" strokeWidth={2} />
          </Link>
        </div>
      ) : (
        <EmptyState compact icon={CalendarClock} title={t('emptyTitle')} description={t('emptyBody')} className="py-4" />
      )}
    </SectionCard>
  );
}
