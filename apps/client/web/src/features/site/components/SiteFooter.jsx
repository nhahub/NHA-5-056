import { getTranslations } from 'next-intl/server';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

export async function SiteFooter({ locale }) {
  const t = await getTranslations({ locale, namespace: 'public.footer' });

  return (
    <footer className={cn('mt-auto border-t', tokens.border, tokens.surfaceAlt)}>
      <div className="mx-auto flex max-w-[1120px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Link href="/" aria-label="Tabibi Go" className="inline-flex"><BrandLogo decorative /></Link>
          <p className={cn('mt-1 text-sm', tokens.textMuted)}>{t('tagline')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Link href="/privacy" prefetch={false} className={cn(tokens.quietLink, 'font-medium')}>
            {t('privacy')}
          </Link>
          <Link href="/terms" prefetch={false} className={cn(tokens.quietLink, 'font-medium')}>
            {t('terms')}
          </Link>
          <p className={tokens.textMuted}>{t('rights', { year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  );
}
