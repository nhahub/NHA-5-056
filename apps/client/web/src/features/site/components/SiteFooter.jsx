import '@/features/landing/styles/landing.css';
import { LandingFooter } from '@/features/landing/components/LandingSections';
import { marketingCopy } from '@/features/landing/content/marketing';

/** Every public page uses the landing page's footer. */
export function SiteFooter({ locale }) {
  const copy = marketingCopy(locale);
  return <LandingFooter copy={copy.footer} links={copy.labels} />;
}
