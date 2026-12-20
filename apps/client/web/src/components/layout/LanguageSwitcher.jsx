'use client';

import { useTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { usePathname, useRouter } from '@/i18n/navigation';

export function LanguageSwitcher() {
  const t = useTranslations('common.language');
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const nextLocale = locale === 'ar' ? 'en' : 'ar';

  function switchLocale() {
    const query = Object.fromEntries(searchParams.entries());
    startTransition(() => {
      router.replace({ pathname, query }, { locale: nextLocale });
    });
  }

  return (
    <Button variant="ghost" size="sm" lang={nextLocale} disabled={pending} onClick={switchLocale}>
      {t('switchTo')}
    </Button>
  );
}
