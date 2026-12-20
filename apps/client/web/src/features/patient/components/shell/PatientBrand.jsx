import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '../../constants/routes';

export function PatientBrand({ compact = false, href = PATIENT_ROUTES.dashboard, className }) {
  const t = useTranslations('common.app');
  return <Link href={href} aria-label={t('name')} className={cn('pt-fade inline-flex h-11 items-center justify-center rounded-lg', compact && 'w-full', tokens.focusRing, className)}>
    <BrandLogo compact={compact} decorative />
  </Link>;
}
