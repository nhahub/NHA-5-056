'use client';

import '@/features/landing/styles/landing.css';
import { useLocale } from 'next-intl';
import { LandingHeader } from '@/features/landing/components/LandingHeader';
import { marketingCopy } from '@/features/landing/content/marketing';

/** Public provider pages share the site header with the landing page. */
export function PublicHeader() {
  const locale = useLocale();
  return <LandingHeader labels={marketingCopy(locale).labels} />;
}
