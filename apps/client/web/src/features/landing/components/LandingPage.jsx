import { BrandIntroduction, CareIntroSection, HeroSection, LandingFooter, ProvidersSection, ServicesSection, WhySection } from './LandingSections';
import { HowItWorks } from './HowItWorks';
import { LandingHeader } from './LandingHeader';
import { SpecialistsSection } from './EditorialSections';
import { BrandEntrance } from './BrandEntrance';
import { LandingStats } from './LandingEditorial';
import { LandingCareJourney } from './LandingCareJourney';

export function LandingPage({ copy, locale, videoSrc }) {
  const navigationLabels = {
    ...copy.nav,
    contact: locale?.startsWith('ar') ? 'تواصل معنا' : 'Contact',
    homeNursing: copy.categories[0],
    doctorVisits: copy.categories[1],
  };

  return (
    <div className="tg-page min-h-dvh overflow-clip bg-background font-sans text-content">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-surface focus:px-5 focus:py-3 focus:text-content">{locale?.startsWith('ar') ? 'تخطّ إلى المحتوى' : 'Skip to content'}</a>
      <LandingHeader labels={navigationLabels} />
      <BrandEntrance />
      <main id="main" tabIndex={-1}>
        <BrandIntroduction copy={copy.intro} />
        <HeroSection
          copy={copy.hero}
          searchCopy={{ ...copy.search, categoriesLabel: copy.search.categoriesLabel }}
          categories={copy.categories}
          videoSrc={videoSrc}
          locale={locale}
        />
        <ServicesSection copy={copy.services} imageAlt={copy.imageAlt} locale={locale} />
        <ProvidersSection copy={copy.providers} locale={locale} imageAlt={copy.imageAlt} />
        <SpecialistsSection locale={locale} />
        <LandingStats locale={locale} />
        <CareIntroSection copy={copy.hero} />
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
