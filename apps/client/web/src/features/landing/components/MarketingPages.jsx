import Image from 'next/image';
import { ArrowRight, Mail, House, ShieldCheck, Heart, Plus } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { LandingHeader } from './LandingHeader';
import { LandingFooter } from './LandingSections';
import { ContactMessageForm } from './ContactMessageForm';
import { CurvedPageHero } from './CurvedPageHero';
import { marketingCopy } from '../content/marketing';

const button = 'group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-primary px-6 py-3 text-sm font-semibold !text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]';
function Shell({ t, children }) {
  return <div className="tg-page min-h-dvh bg-background font-sans text-content">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-surface focus:p-4">{t.skip}</a>
    <LandingHeader labels={t.labels} /><main id="main" tabIndex={-1}>{children}</main><LandingFooter copy={t.footer} links={t.labels} />
  </div>;
}
function Banner(props) {
  return <CurvedPageHero {...props} />;
}
export function AboutPage({ locale }) {
  const t = marketingCopy(locale), c = t.about;
  const icons = [House, ShieldCheck, Heart];
  return <Shell t={t}>
    <Banner copy={c} image="/images/landing/editorial/about-confidence.webp" position="object-[center_42%]" />
    <section className="bg-surface py-16 sm:py-24"><div className="tg-container grid items-center gap-10 md:grid-cols-2 lg:gap-20">
      <div className="relative aspect-[5/4] overflow-hidden rounded-[28px] bg-primary-soft"><Image src="/images/landing/editorial/home-nursing.webp" alt="" fill sizes="(min-width:768px) 48vw, 92vw" className="object-cover" /></div>
      <div><span className="text-sm font-semibold text-primary">{c.kicker}</span><h2 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{c.mission}</h2><p className="mt-5 max-w-[55ch] text-base leading-[1.85] text-content-secondary">{c.body}</p><Link href="/providers" className={`${button} mt-7`}>{c.cta}<ArrowRight className="rtl:rotate-180" size={18} aria-hidden="true" /></Link></div>
    </div></section>
    <section aria-label={c.mission} className="border-y border-line bg-surface-secondary py-12 sm:py-20"><div className="tg-container grid gap-7 md:grid-cols-3">{c.values.map(([title, body], i) => { const Icon = icons[i]; return <article key={title} className="border-t border-line-strong pt-6"><Icon className="text-primary" size={27} aria-hidden="true" /><h3 className="mt-5 text-xl font-semibold">{title}</h3><p className="mt-3 text-sm leading-relaxed text-content-secondary">{body}</p></article> })}</div></section>
    <section className="bg-brand-deep py-14 text-white sm:py-20"><div className="tg-container flex flex-wrap items-center justify-between gap-6"><h2 className="max-w-2xl text-3xl font-semibold text-white">{t.contact.heading}</h2><Link href="/contact" className="inline-flex min-h-12 items-center gap-3 rounded-full bg-white px-6 py-3 font-semibold !text-brand-deep">{t.labels.contact}<ArrowRight size={18} className="rtl:rotate-180" aria-hidden="true" /></Link></div></section>
  </Shell>;
}
export function ContactPage({ locale, faq = [] }) {
  const t = marketingCopy(locale), c = t.contact;
  return <Shell t={t}>
    <Banner copy={c} image="/images/landing/editorial/companionship.webp" />
    <section className="bg-surface py-16 sm:py-24"><div className="tg-container grid items-start gap-10 md:grid-cols-[.9fr_1.1fr] lg:gap-20">
      <div><span className="text-sm font-semibold text-primary">{c.support}</span><h2 className="mt-3 max-w-[20ch] text-3xl font-semibold leading-tight sm:text-4xl">{c.heading}</h2><p className="mt-4 max-w-[50ch] leading-relaxed text-content-secondary">{c.description}</p><div className="mt-9 flex items-center gap-4 border-y border-line py-5"><span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><Mail size={22} aria-hidden="true" /></span><div className="min-w-0"><h3 className="text-sm font-semibold">{c.email}</h3><a href={`mailto:${t.footer.email}`} dir="ltr" className="mt-1 inline-block break-all !text-primary underline underline-offset-4">{t.footer.email}</a></div></div></div>
      <ContactMessageForm copy={c} email={t.footer.email} />
    </div></section>
    {faq.length > 0 && <section className="border-t border-line bg-surface-secondary py-16 sm:py-24"><div className="tg-container grid items-center gap-10 md:grid-cols-2 lg:gap-20"><div><h2 className="mb-7 text-3xl font-semibold sm:text-4xl">{c.faq}</h2><div className="divide-y divide-line-strong border-y border-line-strong">{faq.map(({ q, a }) => <details key={q} className="group py-1"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium [&::-webkit-details-marker]:hidden">{q}<Plus className="shrink-0 text-primary motion-safe:transition-transform group-open:rotate-45" size={20} aria-hidden="true" /></summary><p className="pb-4 pe-6 text-sm leading-relaxed text-content-secondary">{a}</p></details>)}</div></div><div className="relative aspect-[5/4] overflow-hidden rounded-[28px]"><Image src="/images/landing/editorial/about-confidence.webp" alt="" fill sizes="(min-width:768px) 48vw,92vw" className="object-cover object-[65%_center]" /></div></div></section>}
  </Shell>;
}
