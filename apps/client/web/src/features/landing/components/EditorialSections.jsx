'use client';
import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowRight, ChevronLeft, ChevronRight, HeartPulse, MessageCircle } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { LandingImage } from './LandingImage';
import { EDITORIAL_IMAGES, editorialCopy } from '../content/editorial';
import { getLandingCategories } from '../api/landing-api';

const SERVICE_ICONS = [Activity, HeartPulse, MessageCircle];
const SERVICE_MATCH = [
  /physio|physical therap|علاج طبيعي|علاج طبيعى/i,
  /nurs|تمريض/i,
  /speech|language therap|تخاطب|نطق/i,
];
const SERVICE_QUERY = { ar: ['العلاج الطبيعي', 'التمريض', 'التخاطب'], en: ['Physiotherapy', 'Nursing', 'Speech'] };

export function ServiceShowcase({ locale, copy }) {
  const t = editorialCopy(locale), rtl = locale?.startsWith('ar');
  const track = useRef(null);
  const [categories, setCategories] = useState([]);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const controller = new AbortController();
    getLandingCategories({ signal: controller.signal, locale }).then(items => {
      if (!controller.signal.aborted) setCategories(items);
    }).catch(() => { if (!controller.signal.aborted) setCategories([]); });
    return () => controller.abort();
  }, [locale]);
  function updateEdges() {
    const el = track.current; if (!el) return;
    const distance = Math.abs(el.scrollLeft);
    setEdges({ start: distance <= 3, end: distance >= el.scrollWidth - el.clientWidth - 3 });
  }
  useEffect(() => {
    updateEdges();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateEdges);
    if (track.current) observer?.observe(track.current);
    window.addEventListener('resize', updateEdges);
    return () => { observer?.disconnect(); window.removeEventListener('resize', updateEdges); };
  }, [locale]);
  function scroll(delta) {
    const el = track.current; if (!el) return;
    const card = el.querySelector('article');
    const step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(el).columnGap || '0') : el.clientWidth;
    el.scrollBy({ left: delta * (rtl ? -1 : 1) * step, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  return <div>
    <header className="tg-gallery-service-heading relative flex flex-col items-center gap-4 pb-6 md:pb-8">
      <div className="max-w-2xl text-center">
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">{copy.title}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-content-muted md:text-base">{copy.description}</p>
      </div>
      <div className="tg-gallery-service-actions flex items-center gap-2">
        <Link href="/services" className="tg-refined-all me-2 inline-flex items-center gap-2 text-sm font-medium">{rtl ? 'كل الخدمات' : 'All services'}<ArrowRight className="tg-arrow" size={16}/></Link>
        <button type="button" className="tg-rail-control" disabled={edges.start} onClick={() => scroll(-1)} aria-label={rtl ? 'الخدمة السابقة' : 'Previous service'}>{rtl ? <ChevronRight size={20}/> : <ChevronLeft size={20}/>}</button>
        <button type="button" className="tg-rail-control" disabled={edges.end} onClick={() => scroll(1)} aria-label={rtl ? 'الخدمة التالية' : 'Next service'}>{rtl ? <ChevronLeft size={20}/> : <ChevronRight size={20}/>}</button>
      </div>
    </header>
    <div ref={track} onScroll={updateEdges} tabIndex={0} aria-label={copy.title} className="tg-service-rail flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 md:gap-5">
      {t.services.map(([title, description], i) => {
        const Icon = SERVICE_ICONS[i];
        const category = categories.find(item => SERVICE_MATCH[i].test(`${item.nameAr} ${item.nameEn}`));
        const href = { pathname: '/services', query: category ? { category: category.id } : { q: SERVICE_QUERY[rtl ? 'ar' : 'en'][i] } };
        return <article key={title} className="tg-refined-service group relative isolate flex shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="tg-service-wave absolute inset-0 -z-10" aria-hidden="true"><svg width="100%" height="100%" viewBox="0 0 500 260" preserveAspectRatio="none"><path d="M 310 0 C 235 65 356 115 274 181 C 227 222 241 249 225 260 H 500 V 0 Z" fill="currentColor" /></svg></div>
          <div className="tg-refined-service-text relative z-10 flex w-[48%] min-w-0 flex-col items-start justify-between gap-3 p-5 sm:p-6">
            <span className="tg-gallery-service-icon inline-flex items-center justify-center rounded-full" aria-hidden="true"><Icon size={19} /></span>
            <div><h3 className="text-base font-semibold leading-snug sm:text-lg">{title}</h3><p className="mt-1.5 text-xs leading-relaxed text-content-muted">{description}</p></div>
            <Link href={href} className="tg-refined-service-link inline-flex items-center gap-2 text-xs font-semibold sm:text-sm">{rtl ? 'استكشف الخدمة' : 'Explore service'}<ArrowRight size={15} className="tg-arrow"/></Link>
          </div>
          <div className="tg-refined-service-image relative w-[52%] self-stretch"><LandingImage src={EDITORIAL_IMAGES.services[i]} alt="" sizes="(min-width: 1024px) 200px, (min-width: 640px) 30vw, 45vw" className="tg-editorial-cutout" /></div>
        </article>;
      })}
    </div>
  </div>;
}

export function SpecialistsSection({ locale }) {
  const t = editorialCopy(locale);
  const rtl = locale?.startsWith('ar');
  const root = useRef(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      const frame = window.requestAnimationFrame(() => setEntered(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setEntered(true);
        observer.disconnect();
      }
    }, { threshold: 0.15 });
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={root}
      aria-label={t.teamLabel}
      className="relative isolate w-full overflow-hidden bg-background pt-14 sm:pt-20 lg:pt-24"
    >
      {/* Full-bleed, asymmetric wave: separate from the constrained content grid. */}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 1440 480"
        preserveAspectRatio="none"
        className={`pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[46%] w-full text-primary md:h-[70%] motion-safe:transition-opacity motion-safe:duration-1000 ${rtl ? '-scale-x-100' : ''} ${entered ? 'opacity-100' : 'motion-safe:opacity-80'}`}
      >
        <path d="M0 228 C220 305 410 322 608 276 C783 235 835 86 963 45 C1089 5 1155 105 1259 155 C1334 192 1388 180 1440 148 V480 H0Z" fill="var(--primary-soft)" />
        <path d="M0 327 C234 371 405 368 614 333 C794 301 907 168 1041 164 C1194 159 1276 269 1440 231 V480 H0Z" fill="currentColor" opacity="0.07" />
        <path d="M0 278 C236 344 427 346 620 302 C806 260 870 125 982 99 C1114 69 1193 169 1304 205 C1356 222 1400 220 1440 207" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>

      <div className="tg-container relative grid items-center gap-8 md:grid-cols-2 lg:gap-16">
        <div className={`relative z-10 flex min-w-0 flex-col items-start gap-5 md:pb-16 lg:pb-20 motion-safe:transition-[transform,opacity] motion-safe:duration-700 motion-safe:ease-out ${entered ? 'translate-y-0 opacity-100' : 'motion-safe:translate-y-3 motion-safe:opacity-80'}`}>
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-primary sm:text-sm">
            <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
            {t.teamLabel}
          </span>
          <h2 className="max-w-xl text-[clamp(2rem,4vw,3.5rem)] font-semibold leading-[1.25] text-content">
            {rtl ? 'رعاية متخصصة،' : 'Expert care,'}
            <span className="mt-1 block text-primary">
              {rtl ? 'حتى عتبة بيتك.' : 'right at your doorstep.'}
            </span>
          </h2>
          <p className="max-w-md text-sm leading-[1.9] text-content-muted sm:text-base">
            {t.teamBody}
          </p>
          <a
            href="#providers"
            className="group mt-2 inline-flex min-h-12 max-w-full items-center justify-between gap-5 rounded-full bg-primary py-2 ps-6 pe-2 text-sm font-semibold !text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary max-sm:w-full"
          >
            {t.teamCta}
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--on-primary)] text-primary motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" aria-hidden="true">
              <ArrowRight size={18} className="rtl:rotate-180" />
            </span>
          </a>
        </div>

        <div className="relative isolate mx-auto aspect-[1.08] w-full max-w-[580px]">
          <div className={`absolute inset-0 z-10 motion-safe:transition-[transform,opacity] motion-safe:duration-1000 motion-safe:delay-100 motion-safe:ease-out ${entered ? 'translate-y-0 opacity-100' : 'motion-safe:translate-y-4 motion-safe:opacity-80'}`}>
            <LandingImage
              src={EDITORIAL_IMAGES.specialists}
              alt={rtl ? 'أربعة متخصصين في الرعاية الصحية ينظرون إلى أعلى' : 'Four healthcare professionals looking up'}
              sizes="(min-width: 1200px) 580px, (min-width: 768px) 46vw, 90vw"
              className="object-contain object-bottom"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
