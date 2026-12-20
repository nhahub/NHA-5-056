'use client';
import { CalendarDays } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/Button';
import { PROVIDER_ROUTES } from '../../constants/routes';
export function ScheduleLink() {
  const t = useTranslations('provider.schedule');
  return <Link href={PROVIDER_ROUTES.schedule} className={buttonVariants({variant:'secondary', size:'md'})}><CalendarDays className="size-4" aria-hidden="true"/>{t('title')}</Link>;
}
