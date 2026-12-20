import { ServiceShowcase } from './EditorialSections';

export function LandingServices({ copy, locale }) {
  return (
    <section id="services" className="tg-section tg-services tg-refined-services bg-background py-10 md:py-12 lg:py-14">
      <div className="tg-container">
        <ServiceShowcase locale={locale} copy={copy} />
      </div>
    </section>
  );
}
