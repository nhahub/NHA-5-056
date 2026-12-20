'use client';

import '@/features/landing/styles/landing.css';
import { useTranslations } from 'next-intl';
import { LandingHeader } from '@/features/landing/components/LandingHeader';

/** Every public page uses the landing page's header, so the navigation looks the same everywhere. */
export function SiteHeader() {
  const t = useTranslations('landing');
  return <LandingHeader labels={t.raw('nav')} />;
}
