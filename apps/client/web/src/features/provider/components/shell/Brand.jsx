import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';

export function Brand({ compact = false, href = PROVIDER_ROUTES.home, className }) {
  const t = useTranslations('common.app');
  return <Link href={href} aria-label={t('name')} className={cn('inline-flex h-10 items-center justify-center rounded-lg', compact && 'w-10', tokens.focusRing, className)}>
    <BrandLogo compact={compact} decorative />
  </Link>;
}
