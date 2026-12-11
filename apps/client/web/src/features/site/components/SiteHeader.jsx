'use client';

import '@/features/landing/styles/landing.css';
import { useLocale } from 'next-intl';
import { LandingHeader } from '@/features/landing/components/LandingHeader';
import { marketingCopy } from '@/features/landing/content/marketing';

/** Every public page uses the landing page's header, so the navigation looks the same everywhere. */
export function SiteHeader() {
  const locale = useLocale();
  return <LandingHeader labels={marketingCopy(locale).labels} />;
}
