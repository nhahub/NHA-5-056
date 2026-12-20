import '@/features/landing/styles/landing.css';
import { enabled as communityEnabled } from '@/features/community/server';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { HOME_ROUTES, ROLES } from '@/features/auth/constants';
import { getServerUser } from '@/features/auth/services/auth-server';
import { LandingPage } from '@/features/landing/components/LandingPage';
import { redirect } from '@/i18n/navigation';
import { pickMessages } from '@/i18n/pick-messages';
import { accentArabic, accentLatin } from '@/lib/fonts';
import { cn } from '@/lib/utils/cn';

function withPlaceholder(value, token, name) {
  return value.replace(token, `{${name}}`);
}

async function getLandingCopy(locale) {
  const t = await getTranslations({ locale, namespace: 'landing' });
  const providers = t.raw('providers');
  const timeline = t.raw('timeline');

  return {
    nav: {
      mainNavigation: t('nav.mainNavigation'),
      home: t('nav.home'),
      services: t('nav.services'),
      howItWorks: t('nav.howItWorks'),
      about: t('nav.about'),
      contact: t('nav.contact'),
      community: t('nav.community'),
      provider: t('nav.provider'),
      login: t('nav.login'),
      getStarted: t('nav.getStarted'),
      dashboard: t('nav.dashboard'),
      profile: t('nav.profile'),
      logout: t('nav.logout'),
      loggingOut: t('nav.loggingOut'),
      checkingSession: t('nav.checkingSession'),
      sessionUnavailable: t('nav.sessionUnavailable'),
      retry: t('nav.retry'),
      menu: t('nav.menu'),
      closeMenu: t('nav.closeMenu'),
      skipToContent: t('nav.skipToContent'),
    },
    hero: {
      ariaLabel: t('hero.ariaLabel'),
      kicker: t('intro.eyebrow'),
      title: t('hero.title'),
      description: t('hero.body'),
      body: t('hero.body'),
      findProvider: t('hero.findProvider'),
      exploreServices: t('hero.exploreServices'),
      imageAlt: t('hero.imageAlt'),
    },
    search: {
      categoriesLabel: t('search.categoriesLabel'),
      serviceLabel: t('search.serviceLabel'),
      servicePlaceholder: t('search.servicePlaceholder'),
      locationLabel: t('search.locationLabel'),
      locationPlaceholder: t('search.locationPlaceholder'),
      locationUnsupported: t('search.locationUnsupported'),
      submit: t('search.submit'),
      loading: t('search.loading'),
      error: t('search.error'),
      empty: t('search.empty'),
      resultsTitle: t.raw('search.resultsTitle'),
      viewService: t('search.viewService'),
      fromPrice: t.raw('search.fromPrice'),
      duration: t.raw('search.duration'),
      categoriesError: t('search.categoriesError'),
      categoriesEmpty: t('search.categoriesEmpty'),
    },
    categories: t.raw('categories'),
    providers: {
      title: providers.title,
      description: providers.description,
      viewAll: providers.viewAll,
      verified: providers.verified,
      viewProfile: providers.viewProfile,
      years: withPlaceholder(t('providers.years', { count: '__COUNT__' }), '__COUNT__', 'count'),
      reviewCount: withPlaceholder(t('providers.reviewCount', { count: '__COUNT__' }), '__COUNT__', 'count'),
      loading: t('providers.loading'),
      error: t('providers.error'),
      empty: t('providers.empty'),
      retry: t('providers.retry'),
    },
    services: {
      title: t('services.title'),
      description: t('services.description'),
      explore: t('services.explore'),
      loading: t('services.loading'),
      error: t('services.error'),
      empty: t('services.empty'),
      retry: t('services.retry'),
      fromPrice: t.raw('services.fromPrice'),
      duration: t.raw('services.duration'),
    },
    timeline: {
      title: timeline.title,
      description: timeline.description,
      step: withPlaceholder(t('timeline.step', { number: '__NUMBER__' }), '__NUMBER__', 'number'),
      stepNumber: withPlaceholder(t('timeline.step', { number: '__NUMBER__' }), '__NUMBER__', 'number'),
      items: timeline.items,
    },
    why: {
      eyebrow: t('why.eyebrow'),
      title: t('why.title'),
      description: t('why.description'),
      licensedValue: t('why.licensedValue'),
      licensedLabel: t('why.licensedLabel'),
      ratingValue: t('why.ratingValue'),
      ratingLabel: t('why.ratingLabel'),
      items: t.raw('why.items'),
    },
    recruitment: {
      eyebrow: t('recruitment.eyebrow'),
      title: t('recruitment.title'),
      description: t('recruitment.description'),
      points: t.raw('recruitment.points'),
      cta: t('recruitment.cta'),
    },
    finalCta: {
      title: t('finalCta.title'),
      description: t('finalCta.description'),
      cta: t('finalCta.cta'),
    },
    footer: {
      description: t('footer.description'),
      platform: t('footer.platform'),
      care: t('footer.care'),
      contact: t('footer.contact'),
      city: t('footer.city'),
      email: t('footer.email'),
      copyright: t('footer.copyright'),
    },
    imageAlt: t.raw('imageAlt'),
  };
}

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing' });
  return {
    title: t('meta.title'),
    description: t('meta.description'),
  };
}

export default async function HomePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Signed-in users start on their own home: the patient dashboard or the provider workspace.
  // Guests (and accounts that have not picked a role yet) get the landing page.
  const user = await getServerUser();
  if (user?.role === ROLES.PROVIDER) {
    redirect({ href: communityEnabled && user.providerOnboardingComplete ? "/community" : HOME_ROUTES.providerDashboard, locale });
  }
  if (user?.role === ROLES.PATIENT) {
    redirect({ href: communityEnabled ? "/community" : HOME_ROUTES.patient, locale });
  }

  const messages = await getMessages();
  const copy = await getLandingCopy(locale);

  return (
    <NextIntlClientProvider locale={locale} messages={pickMessages(messages, ['common', 'landing'])}>
      <div className={cn(accentArabic.variable, accentLatin.variable, 'flex min-h-dvh flex-col')}>
        <LandingPage copy={copy} locale={locale} />
      </div>
    </NextIntlClientProvider>
  );
}
