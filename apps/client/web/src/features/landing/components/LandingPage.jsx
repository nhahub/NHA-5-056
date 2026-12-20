import { getTranslations } from 'next-intl/server';
import { LandingCommunity } from '@/features/community/LandingCommunity';
import { enabled, getCommunity } from '@/features/community/server';
import { HeroSection, LandingFooter, ProvidersSection, ServicesSection, WhySection } from './LandingSections';
import { LandingAssistant } from './LandingAssistant';
import { LandingMarquee } from './LandingMarquee';
import { HowItWorks } from './HowItWorks';
import { LandingHeader } from './LandingHeader';
import { SpecialistsSection } from './EditorialSections';
import { LandingStats } from './LandingEditorial';
import { LandingCareJourney } from './LandingCareJourney';

export async function LandingPage({ copy, locale }) {
  let communityPreview;
  if(enabled)try{communityPreview=await getCommunity("/posts",{limit:6},1800);}catch{}
  const t = await getTranslations({ locale, namespace: 'landing.marquee' });
  const navigationLabels = {
    ...copy.nav,
    homeNursing: copy.categories[0],
    doctorVisits: copy.categories[1],
  };

  return (
    <div className="tg-page min-h-dvh overflow-clip bg-background font-sans text-content">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-surface focus:px-5 focus:py-3 focus:text-content">{copy.nav.skipToContent}</a>
      <LandingHeader labels={navigationLabels} />
      {/* <BrandEntrance /> */}
      <main id="main" tabIndex={-1}>
        <HeroSection
          copy={copy.hero}
          searchCopy={{ ...copy.search, categoriesLabel: copy.search.categoriesLabel }}
          categories={copy.categories}
          locale={locale}
        />
        <ServicesSection copy={copy.services} imageAlt={copy.imageAlt} locale={locale} />
        <ProvidersSection copy={copy.providers} locale={locale} imageAlt={copy.imageAlt} />
        <LandingMarquee label={t('label')} primary={t.raw('primary')} secondary={t.raw('secondary')} />
        <LandingCommunity initial={communityPreview}/>
        <LandingAssistant />
        <SpecialistsSection locale={locale} />
        <LandingStats locale={locale} />
        <HowItWorks copy={copy.timeline} locale={locale} />
        <WhySection copy={copy.why} />
        <LandingCareJourney
          recruitment={copy.recruitment}
          finalCta={copy.finalCta}
          imageAlt={copy.imageAlt}
        />
      </main>
      <LandingFooter copy={copy.footer} links={navigationLabels} />
    </div>
  );
}
