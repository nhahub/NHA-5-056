import { Suspense } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CreditCard,
  Heart,
  House,
  LockKeyhole,
  Search,
  ShieldCheck,
  UserRoundCheck,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { AUTH_ROUTES } from '@/features/auth/constants';
import { Brand } from '@/features/provider/components/shell/Brand';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { CareCarousel } from './LandingEditorial';
import { LandingProviders } from './LandingProviders';
import { LandingSearch } from './LandingSearch';
import { LandingServices } from './LandingServices';
import { WhyCareCarousel } from './WhyCareCarousel';

const BENEFIT_ICONS = [ShieldCheck, House, CalendarDays, CreditCard, Heart, LockKeyhole];
const STEP_ICONS = [Search, UserRoundCheck, House];

function ArrowIcon({ className = '' }) {
  return <ArrowRight aria-hidden="true" className={`tg-arrow ${className}`} size={18} />;
}

export { BrandIntroduction } from './BrandIntroduction';

export function HeroSection({ copy, searchCopy, categories, locale }) {
  return (
    <section aria-label={copy.ariaLabel} className="tg-editorial-hero tg-refined-hero relative bg-background pb-2 md:pb-4">
      <CareCarousel locale={locale} />
      <LandingSearch copy={searchCopy} fallbackCategories={categories} locale={locale} />
    </section>
  );
}

export function CareIntroSection({ copy }) {
  return (
    <section className="tg-container grid items-start gap-6 border-t border-line py-12 md:grid-cols-[2fr_3fr] md:gap-14 lg:py-20">
      <h2 className="text-3xl font-medium leading-tight tracking-tight md:text-4xl">{copy.title}</h2>
      <div className="flex flex-col items-start gap-5">
        <p className="text-lg leading-relaxed text-content-muted">{copy.body}</p>
        <div className="flex flex-wrap gap-3">
          <a className="tg-button tg-button-primary" href="#providers">{copy.findProvider}<ArrowIcon /></a>
          <a className="tg-button tg-button-outline" href="#services">{copy.exploreServices}</a>
        </div>
      </div>
    </section>
  );
}

export function ProvidersSection({ copy, locale }) {
  return <LandingProviders copy={copy} locale={locale} />;
}

export function ServicesSection({ copy, imageAlt, locale }) {
  return <LandingServices copy={copy} imageAlt={imageAlt} locale={locale} />;
}

export function WhySection({ copy }) {
  return (
    <section id="why-tabibi" aria-labelledby="why-tabibi-title" className="relative isolate overflow-hidden bg-surface-secondary py-14 md:py-20 lg:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-linear-to-t from-primary-soft/55 via-primary-soft/15 to-transparent" />
      <div className="tg-container relative">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14 xl:gap-20">
          <div className="min-w-0 lg:order-2">
            <header className="mb-7 flex flex-col items-start gap-4 lg:mb-10">
              <span className="inline-flex items-center gap-2.5 text-xs font-semibold tracking-wide text-primary sm:text-sm">
                <span aria-hidden="true" className="h-px w-8 bg-primary" />
                {copy.eyebrow}
              </span>
              <h2 id="why-tabibi-title" className="m-0 max-w-[18ch] text-[clamp(2rem,3.5vw,3.5rem)] font-semibold leading-[1.13] tracking-tight text-content [text-wrap:balance]">{copy.title}</h2>
              <p className="m-0 max-w-[58ch] text-base leading-[1.8] text-content-secondary">{copy.description}</p>
            </header>

            <ul className="m-0 grid list-none gap-x-7 p-0 sm:grid-cols-2 xl:gap-x-9">
              {copy.items.map((benefit, index) => {
                const Icon = BENEFIT_ICONS[index] || ShieldCheck;
                return (
                  <li key={benefit.title} className="group relative flex min-w-0 items-start gap-3.5 border-t border-line py-5 sm:py-6">
                    <span className="relative inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-primary-soft text-primary motion-safe:transition-colors motion-safe:duration-300 group-hover:bg-primary group-hover:text-on-primary">
                      <Icon aria-hidden="true" size={22} strokeWidth={1.65} className="motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-translate-y-0.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="m-0 text-base font-semibold leading-snug text-content">{benefit.title}</h3>
                      <p className="m-0 mt-1.5 text-sm leading-[1.75] text-content-secondary">{benefit.description}</p>
                    </div>
                    <span aria-hidden="true" className="pointer-events-none absolute start-0 top-0 h-px w-full origin-left scale-x-0 bg-primary/60 motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-x-100 rtl:origin-right" />
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="relative min-w-0 lg:order-1">
            <div aria-hidden="true" className="pointer-events-none absolute -inset-x-4 -bottom-4 top-16 -z-10 rounded-[40px] border border-primary/15 sm:-inset-x-5" />
            <div className="overflow-hidden rounded-[28px] border border-line bg-surface shadow-lg sm:rounded-[36px]">
              <WhyCareCarousel />
              <dl className="m-0 grid grid-cols-2 bg-surface px-3 py-5 sm:px-6 sm:py-7">
                {[
                  { value: copy.licensedValue, label: copy.licensedLabel, Icon: ShieldCheck },
                  { value: copy.ratingValue, label: copy.ratingLabel, Icon: Heart },
                ].map(({ value, label, Icon }, index) => (
                  <div key={index} className={`flex min-w-0 flex-col items-start gap-1.5 px-3 sm:px-4 ${index ? 'border-s border-line' : ''}`}>
                    <Icon aria-hidden="true" size={18} strokeWidth={1.7} className="mb-1 text-primary" />
                    <dt className="order-2 text-xs leading-relaxed text-content-secondary sm:text-sm">{label}</dt>
                    <dd className="m-0 text-2xl font-semibold leading-none tracking-tight text-content tabular-nums sm:text-3xl">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter({ copy, links }) {
  return (
    <footer className="tg-footer border-t border-line bg-surface py-16 pb-8 max-md:py-10 max-md:pb-6">
      <div className="tg-container">
        <div className="tg-footer-grid grid grid-cols-[4fr_2fr_3fr_3fr] gap-8 border-b border-line pb-12 md:max-lg:grid-cols-[2fr_1fr_1.5fr_1.5fr] md:max-lg:gap-5 max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-6 max-md:pb-6">
          <div className="tg-footer-brand col-span-full flex min-w-0 flex-col items-start gap-4 md:col-span-1 max-md:col-span-full">
            <Brand href="/" className="tg-brand" />
            <p className="max-md:max-w-full">{copy.description}</p>
          </div>
          <div className="tg-footer-column flex min-w-0 flex-col items-start gap-1">
            <h2>{copy.platform}</h2>
            <Link href="/#top">{links.home}</Link>
            <Link href="/#services">{links.services}</Link>
            <Link href="/#how-it-works">{links.howItWorks}</Link>
            <Link href="/about">{links.about}</Link>
            <Link href="/contact">{links.contact || copy.contact}</Link>
          </div>
          <div className="tg-footer-column flex min-w-0 flex-col items-start gap-1">
            <h2>{copy.care}</h2>
            <Link href="/#services">{links.homeNursing}</Link>
            <Link href="/#services">{links.doctorVisits}</Link>
            <Link href="/#become-provider">{links.provider}</Link>
            <Link href={AUTH_ROUTES.login}>{links.login}</Link>
          </div>
          <div className="tg-footer-column tg-footer-contact flex min-w-0 flex-col items-start gap-1">
            <h2>{copy.contact}</h2>
            <p>{copy.city}</p>
            {copy.phone ? <a dir="ltr" href={`tel:${copy.phone.replace(/\s/g, '')}`}>{copy.phone}</a> : null}
            {copy.email ? <a href={`mailto:${copy.email}`}>{copy.email}</a> : null}
            <Suspense fallback={<span className="tg-footer-settings mt-2 flex items-center gap-1" aria-hidden="true" />}>
              <div className="tg-footer-settings mt-2 flex items-center gap-1">
                <LanguageSwitcher />
                <ThemeToggle />
              </div>
            </Suspense>
          </div>
        </div>
        <div className="tg-footer-bottom flex items-center justify-between gap-6 pt-6 text-xs leading-4 text-content-muted max-md:flex-col max-md:items-start max-md:gap-2 max-md:pt-4">
          <p>{copy.copyright}</p>
        </div>
      </div>
    </footer>
  );
}
