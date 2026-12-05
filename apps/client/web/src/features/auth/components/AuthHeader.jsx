'use client';

import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { BrandLogo } from '@/components/layout/BrandLogo';

export function AuthHeader() {
  const t = useTranslations('common');

  return (
    <header className="flex h-16 shrink-0 items-center justify-between px-6 sm:px-8 lg:h-20">
      <Link href="/" aria-label={t('app.name')} className={cn('flex shrink-0 items-center rounded-md', tokens.focusRing)}>
        <BrandLogo decorative />
      </Link>
      <div className="flex items-center gap-1">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </header>
  );
}
