'use client';

import { ChevronLeft, MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { pickLocalized } from '../../lib/catalog';
import { areaLabel } from '../../constants/egypt-areas';
import { visitRoute } from '../../constants/routes';
import { STATUS_TONE } from '../../constants/statuses';
import { ProviderAvatar } from '../common/ProviderAvatar';
import { StatusBadge } from '../common/StatusBadge';
import { WhenText } from '../common/WhenText';

export function VisitCard({ visit }) {
  const tr = useTranslations('provider.requestStatus');
  const locale = useLocale();

  return (
    <li>
      <Link
        href={visitRoute(visit.id)}
        className={cn(
          'flex items-center gap-4 rounded-2xl border p-4 transition-colors sm:p-5',
          tokens.surface,
          tokens.border,
          tokens.hoverCard,
          tokens.focusRing,
        )}
      >
        <ProviderAvatar name={visit.patient.name} photoUrl={visit.patient.photoUrl} size={44}/>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <WhenText value={visit.scheduledAt} className={cn('text-sm leading-5 font-semibold', tokens.text)} />
            <StatusBadge tone={STATUS_TONE.request[visit.status] ?? 'neutral'}>{tr(visit.status)}</StatusBadge>
          </div>
          <p className={cn('mt-1 truncate text-sm leading-5', tokens.text)}>
            {pickLocalized(visit.service.nameAr, visit.service.nameEn, locale) || visit.service.title} · {visit.patient.name}
          </p>
          {visit.location.city || visit.location.governorate ? (
            <p className={cn('mt-0.5 flex items-center gap-1.5 truncate text-sm leading-5', tokens.textSecondary)}>
              <MapPin aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
              {areaLabel(visit.location, locale)}
            </p>
          ) : null}
        </div>
        <ChevronLeft aria-hidden="true" className={cn('size-5 shrink-0 ltr:rotate-180', tokens.textMuted)} />
      </Link>
    </li>
  );
}
