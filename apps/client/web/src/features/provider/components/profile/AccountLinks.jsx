'use client';

import { ChevronLeft, FileText, MapPinned } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';

const LINKS = [
  { key: 'documents', href: PROVIDER_ROUTES.documents, icon: FileText },
  { key: 'availability', href: PROVIDER_ROUTES.availability, icon: MapPinned },
];

/** Pages that aren't in the phone tab bar. */
export function AccountLinks() {
  const t = useTranslations('provider.profile.links');
  return (
    <nav aria-label={t('label')}>
      <ul className={cn('divide-y rounded-2xl border', tokens.divideLine, tokens.surface, tokens.border)}>
        {LINKS.map(({ key, href, icon: Icon }) => (
          <li key={key}>
            <Link
              href={href}
              className={cn(
                'flex items-center gap-3.5 p-4 transition-colors first:rounded-t-2xl last:rounded-b-2xl sm:px-5',
                tokens.hoverFill,
                tokens.focusRing,
              )}
            >
              <span aria-hidden="true" className={cn('flex size-9 items-center justify-center rounded-[10px]', tokens.surfaceAlt, tokens.textSecondary)}>
                <Icon className="size-[18px]" strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-sm leading-5 font-semibold', tokens.text)}>{t(`${key}.title`)}</span>
                <span className={cn('block text-sm leading-5', tokens.textSecondary)}>{t(`${key}.body`)}</span>
              </span>
              <ChevronLeft aria-hidden="true" className={cn('size-5 shrink-0 ltr:rotate-180', tokens.textMuted)} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
