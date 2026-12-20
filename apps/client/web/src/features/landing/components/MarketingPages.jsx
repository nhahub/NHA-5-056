import Image from 'next/image';
import { ArrowRight, Mail, Plus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link, getPathname } from '@/i18n/navigation';
import { AUTH_ROUTES, INTENT_PROVIDER } from '@/features/auth/constants';
import { categoryName } from '@/features/provider/lib/catalog';
import { SITE_URL } from '@/lib/site';
import { LandingFooter } from './LandingSections';
import { ContactMessageForm } from './ContactMessageForm';
import { CurvedPageHero } from './CurvedPageHero';

const button = 'inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-primary px-6 py-3 text-sm font-semibold !text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';
const providerRegistration = { pathname: AUTH_ROUTES.register, query: { intent: INTENT_PROVIDER } };

async function getSiteChrome(locale) {
  const t = await getTranslations({ locale, namespace: 'landing' });
  const labels = t.raw('nav');
  const categories = t.raw('categories');

  return {
    labels: { ...labels, homeNursing: categories[0], doctorVisits: categories[1] },
    footer: t.raw('footer'),
  };
}

function MarketingShell({ chrome, children }) {
  return (
    <div className="tg-page tg-marketing-page min-h-dvh bg-background font-sans text-content">
      <main id="main" tabIndex={-1}>{children}</main>
      <LandingFooter copy={chrome.footer} links={chrome.labels} />
    </div>
  );
}

function PageHero({ copy, image, position, href }) {
  return (
    <CurvedPageHero
      copy={copy}
      image={image}
      position={position}
      cta={{ label: copy.ctaLabel, href }}
      nav={false}
    />
  );
}

function Breadcrumbs({ label, home, current }) {
  return (
    <nav aria-label={label} className="mb-8 text-sm text-content-secondary">
      <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        <li><Link href="/" className="underline-offset-4 hover:text-primary hover:underline">{home}</Link></li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="font-medium text-content">{current}</li>
      </ol>
    </nav>
  );
}

function JsonLd({ value }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(value).replace(/</g, '\\u003c') }} />;
}

function buildPageSchema({ locale, href, type, title, description, home, current, email }) {
  const url = new URL(getPathname({ href, locale }), SITE_URL).href;
  const homeUrl = new URL(getPathname({ href: '/', locale }), SITE_URL).href;
  const organizationId = new URL('/#organization', SITE_URL).href;
  const breadcrumbId = `${url}#breadcrumb`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: 'Tabibi Go',
        url: new URL('/', SITE_URL).href,
        email,
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email,
          availableLanguage: ['Arabic', 'English'],
        },
      },
      {
        '@type': type,
        '@id': `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: locale,
        about: { '@id': organizationId },
        breadcrumb: { '@id': breadcrumbId },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': breadcrumbId,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: home, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: current, item: url },
        ],
      },
    ],
  };
}

function SectionHeading({ eyebrow, title, description, id }) {
  return (
    <header className="mb-8 max-w-3xl">
      {eyebrow ? <p className="mb-2 text-sm font-semibold text-primary">{eyebrow}</p> : null}
      <h2 id={id} className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{title}</h2>
      {description ? <p className="mt-4 max-w-[65ch] leading-[1.8] text-content-secondary">{description}</p> : null}
    </header>
  );
}

function FaqList({ title, items, headingId }) {
  return (
    <section aria-labelledby={headingId} className="border-t border-line bg-surface-secondary py-14 sm:py-20">
      <div className="tg-container">
        <h2 id={headingId} className="mb-7 text-3xl font-semibold sm:text-4xl">{title}</h2>
        <div className="divide-y divide-line-strong border-y border-line-strong">
          {items.map(({ q, a }) => (
            <details key={q} className="group py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                {q}
                <Plus className="shrink-0 text-primary motion-safe:transition-transform group-open:rotate-45" size={20} aria-hidden="true" />
              </summary>
              <p className="pb-4 pe-8 text-sm leading-relaxed text-content-secondary">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export async function AboutPage({ locale, categories = [], categoriesError = false }) {
  const t = await getTranslations({ locale, namespace: 'public' });
  const c = t.raw('marketing.about');
  const chrome = await getSiteChrome(locale);
  const email = chrome.footer.email;
  const schema = buildPageSchema({
    locale,
    href: '/about',
    type: 'AboutPage',
    title: c.meta.title,
    description: c.meta.description,
    home: c.breadcrumbs.home,
    current: c.breadcrumbs.current,
    email,
  });

  return (
    <MarketingShell chrome={chrome}>
      <JsonLd value={schema} />
      <PageHero copy={c.hero} image="/images/landing/editorial/about-confidence.webp" position="object-[center_42%]" href="/services" />

      <section aria-labelledby="about-intro-title" className="bg-surface py-12 sm:py-16">
        <div className="tg-container">
          <Breadcrumbs label={t('marketing.breadcrumbLabel')} home={c.breadcrumbs.home} current={c.breadcrumbs.current} />
          <div className="grid items-center gap-10 md:grid-cols-2 lg:gap-16">
            <div>
              <p className="text-sm font-semibold text-primary">{c.intro.eyebrow}</p>
              <h2 id="about-intro-title" className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{c.intro.title}</h2>
              <p className="mt-5 max-w-[58ch] leading-[1.85] text-content-secondary">{c.intro.body}</p>
              <h3 className="mt-7 text-lg font-semibold">{c.intro.problemTitle}</h3>
              <p className="mt-2 max-w-[58ch] leading-[1.8] text-content-secondary">{c.intro.problemBody}</p>
              <h3 className="mt-6 text-lg font-semibold">{c.intro.connectionTitle}</h3>
              <p className="mt-2 max-w-[58ch] leading-[1.8] text-content-secondary">{c.intro.connectionBody}</p>
            </div>
            <div className="relative aspect-[5/4] overflow-hidden rounded-[28px] bg-primary-soft">
              <Image
                src="/images/landing/editorial/home-nursing.webp"
                alt={c.imageAlt}
                fill
                sizes="(min-width:768px) 48vw, 92vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-values-title" className="border-y border-line bg-surface-secondary py-12 sm:py-18">
        <div className="tg-container grid gap-8 md:grid-cols-2">
          {[c.mission, c.vision].map((item, index) => (
            <article key={item.title} className="border-t border-line-strong pt-6">
              <h2 id={index === 0 ? 'about-values-title' : undefined} className="mt-3 text-2xl font-semibold">{item.title}</h2>
              <p className="mt-3 max-w-[55ch] leading-relaxed text-content-secondary">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="about-services" aria-labelledby="about-services-title" className="bg-surface py-14 sm:py-20">
        <div className="tg-container">
          <SectionHeading id="about-services-title" eyebrow={c.services.eyebrow} title={c.services.title} description={c.services.description} />
          {categoriesError ? (
            <div className="rounded-2xl border border-status-error bg-status-error-bg p-5 text-status-error" role="alert">
              <p>{c.services.unavailable}</p>
              <Link href="/services" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">{c.services.link}<ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" /></Link>
            </div>
          ) : categories.length ? (
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link href={{ pathname: '/services', query: { category: category.id } }} className="flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4 font-semibold text-content shadow-sm transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                    <span>{categoryName(category, locale)}</span>
                    <ArrowRight size={18} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-content-secondary">{c.services.empty}</p>
              <Link href="/services" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-4">{c.services.link}<ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" /></Link>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="about-workflow-title" className="bg-surface-secondary py-14 sm:py-20">
        <div className="tg-container">
          <SectionHeading id="about-workflow-title" title={c.workflow.title} description={c.workflow.description} />
          <ol className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {c.workflow.steps.map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
                <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-primary-soft font-semibold text-primary">{new Intl.NumberFormat(locale).format(index + 1)}</span>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-content-secondary">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="about-trust-title" className="bg-surface py-14 sm:py-20">
        <div className="tg-container">
          <SectionHeading id="about-trust-title" title={c.trust.title} description={c.trust.description} />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {c.trust.items.map((item) => (
              <article key={item.title} className="rounded-2xl border border-line bg-surface-secondary p-5">
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-content-secondary">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="about-advantages-title" className="bg-surface-secondary py-14 sm:py-20">
        <div className="tg-container">
          <SectionHeading id="about-advantages-title" title={c.advantages.title} />
          <div className="grid gap-4 sm:grid-cols-2">
            {c.advantages.items.map((item) => (
              <article key={item.title} className="border-s-2 border-primary ps-5">
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-content-secondary">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="about-audience-title" className="bg-surface py-14 sm:py-20">
        <div className="tg-container">
          <SectionHeading id="about-audience-title" title={c.audience.title} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.audience.items.map((item) => (
              <article key={item.title} className="rounded-2xl bg-primary-soft p-5">
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-content-secondary">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="about-technology-title" className="bg-brand-deep py-14 text-white sm:py-20">
        <div className="tg-container">
          <h2 id="about-technology-title" className="max-w-3xl text-3xl font-semibold sm:text-4xl">{c.technology.title}</h2>
          <p className="mt-5 max-w-[70ch] leading-[1.85] text-white/85">{c.technology.body}</p>
        </div>
      </section>

      <FaqList title={c.faq.title} items={c.faq.items} headingId="about-faq-title" />

      <section aria-labelledby="about-cta-title" className="bg-surface py-14 sm:py-20">
        <div className="tg-container rounded-[28px] bg-primary-soft p-6 sm:p-10">
          <h2 id="about-cta-title" className="text-3xl font-semibold sm:text-4xl">{c.cta.title}</h2>
          <p className="mt-3 max-w-[60ch] text-content-secondary">{c.cta.body}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/services" className={button}>{c.cta.services}<ArrowRight size={18} aria-hidden="true" className="rtl:rotate-180" /></Link>
            <Link href={AUTH_ROUTES.register} className="inline-flex min-h-12 items-center justify-center rounded-full border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-content hover:border-primary/40 hover:text-primary">{c.cta.register}</Link>
            <Link href={providerRegistration} className="inline-flex min-h-12 items-center justify-center rounded-full border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-content hover:border-primary/40 hover:text-primary">{c.cta.provider}</Link>
            <Link href="/contact" className="inline-flex min-h-12 items-center justify-center rounded-full border border-line-strong bg-surface px-6 py-3 text-sm font-semibold text-content hover:border-primary/40 hover:text-primary">{c.cta.contact}</Link>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}

export async function ContactPage({ locale, communityEnabled = false }) {
  const t = await getTranslations({ locale, namespace: 'public' });
  const c = t.raw('marketing.contact');
  const chrome = await getSiteChrome(locale);
  const email = chrome.footer.email;
  const supportTopics = c.support.items.filter((item) => communityEnabled || item.key !== 'community');
  const schema = buildPageSchema({
    locale,
    href: '/contact',
    type: 'ContactPage',
    title: c.meta.title,
    description: c.meta.description,
    home: c.breadcrumbs.home,
    current: c.breadcrumbs.current,
    email,
  });

  return (
    <MarketingShell chrome={chrome}>
      <JsonLd value={schema} />
      <PageHero copy={c.hero} image="/images/landing/editorial/companionship.webp" position="object-center" href="#contact-options" />

      <section id="contact-options" aria-labelledby="contact-intro-title" className="bg-surface py-12 sm:py-16">
        <div className="tg-container">
          <Breadcrumbs label={t('marketing.breadcrumbLabel')} home={c.breadcrumbs.home} current={c.breadcrumbs.current} />
          <div className="grid items-start gap-8 md:grid-cols-[1.1fr_.9fr] lg:gap-16">
            <div>
              <h2 id="contact-intro-title" className="text-3xl font-semibold leading-tight sm:text-4xl">{c.intro.title}</h2>
              <p className="mt-4 max-w-[60ch] leading-[1.8] text-content-secondary">{c.intro.body}</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface-secondary p-5 sm:p-7">
              <h3 className="text-lg font-semibold">{c.channels.title}</h3>
              <div className="mt-4 flex items-start gap-4">
                <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><Mail size={22} /></span>
                <div className="min-w-0">
                  <p className="font-semibold">{c.channels.emailLabel}</p>
                  <a href={`mailto:${email}`} dir="ltr" className="mt-1 inline-block break-all text-primary underline underline-offset-4">{email}</a>
                  <p className="mt-3 text-sm leading-relaxed text-content-secondary">{c.channels.emailBody}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="contact-support-title" className="bg-surface-secondary py-14 sm:py-20">
        <div className="tg-container">
          <SectionHeading id="contact-support-title" title={c.support.title} />
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {supportTopics.map((item) => (
              <li key={item.key}>
                <a
                  href={`mailto:${email}?subject=${encodeURIComponent(item.subject)}`}
                  className="block h-full min-h-36 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <h3 className="font-semibold text-content">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-content-secondary">{item.body}</p>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="contact-form" aria-labelledby="contact-form-heading" className="bg-surface py-14 sm:py-20">
        <div className="tg-container grid items-start gap-8 md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-3xl font-semibold sm:text-4xl">{c.form.title}</h2>
            <p className="mt-4 max-w-[55ch] leading-relaxed text-content-secondary">{c.form.notice}</p>
          </div>
          <ContactMessageForm copy={c.form} email={email} />
        </div>
      </section>

      <section aria-labelledby="contact-emergency-title" className="border-y border-status-warning bg-status-warning-bg py-8 text-content">
        <div className="tg-container">
          <h2 id="contact-emergency-title" className="text-xl font-semibold">{c.emergency.title}</h2>
          <p className="mt-2 max-w-[75ch] leading-relaxed">{c.emergency.body}</p>
        </div>
      </section>

      <FaqList title={c.faq.title} items={c.faq.items} headingId="contact-faq-title" />

      <section aria-labelledby="contact-links-title" className="bg-surface py-12 sm:py-16">
        <div className="tg-container">
          <h2 id="contact-links-title" className="mb-5 text-2xl font-semibold">{c.links.title}</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/about" className="inline-flex min-h-12 items-center rounded-full border border-line-strong px-5 font-semibold hover:border-primary/40 hover:text-primary">{c.links.about}</Link>
            <Link href="/services" className="inline-flex min-h-12 items-center rounded-full border border-line-strong px-5 font-semibold hover:border-primary/40 hover:text-primary">{c.links.services}</Link>
            <Link href={providerRegistration} className="inline-flex min-h-12 items-center rounded-full border border-line-strong px-5 font-semibold hover:border-primary/40 hover:text-primary">{c.links.provider}</Link>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
