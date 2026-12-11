'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, ShieldCheck, Star, UserRound } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { publicProfilePath } from '@/features/provider/lib/slug';
import { photoSrc } from '@/features/provider/lib/photo';
import { getTopRatedProviders } from '../api/landing-api';
import { LandingImage } from './LandingImage';

const IMAGE_SIZES = '(min-width: 1280px) 280px, (min-width: 768px) 45vw, 90vw';
const FACE = 'relative col-start-1 row-start-1 min-w-0 overflow-hidden rounded-[22px] border [backface-visibility:hidden] [-webkit-backface-visibility:hidden]';

function ProviderFlipCard({ provider, copy, locale, numberFormat, ratingFormat }) {
  const [hovered, setHovered] = useState(false);
  const [manual, setManual] = useState(null);
  const [linkFocused, setLinkFocused] = useState(false);
  const toggleRef = useRef(null);
  const infoId = useId();
  const flipped = manual ?? (hovered || linkFocused);
  const photo = photoSrc(provider.photoUrl);
  const ar = locale === 'ar';
  const label = flipped
    ? (ar ? 'إظهار صورة' : 'Show photo of')
    : (ar ? 'عرض تفاصيل' : 'Show details for');

  return (
    <article
      className="relative isolate min-w-0 rounded-[22px] [perspective:1350px]"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
          setHovered(true);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') {
          setHovered(false);
          setManual(null);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && flipped) {
          event.preventDefault();
          toggleRef.current?.focus();
          setLinkFocused(false);
          setManual(false);
        }
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        aria-controls={infoId}
        aria-expanded={flipped}
        aria-label={`${label} ${provider.fullName}`}
        onClick={() => setManual(!flipped)}
        className={`absolute z-10 cursor-pointer border-0 bg-transparent p-0 text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-orange)] ${flipped ? 'end-3 top-3 size-11 rounded-full' : 'inset-0 rounded-[22px]'}`}
      >
        <span className={`absolute grid size-11 place-items-center rounded-full border transition-colors motion-reduce:transition-none ${flipped ? 'inset-0 border-white/30 bg-white/10 hover:bg-white/20' : 'end-3 bottom-3 border-white/60 bg-brand-deep/70 hover:bg-brand-teal'}`}>
          <RotateCcw size={19} strokeWidth={1.65} aria-hidden="true" />
        </span>
      </button>

      <div className={`relative grid min-h-[390px] h-full rounded-[22px] [transform-style:preserve-3d] transition-transform duration-[720ms] ease-[cubic-bezier(.22,.7,.22,1)] motion-reduce:transition-none xl:min-h-[375px] ${flipped ? '[transform:rotateY(180deg)]' : '[transform:rotateY(0deg)]'}`}>
        {/* Front: real provider portrait; no text or fake photographs. */}
        <div className={`${FACE} pointer-events-none border-line bg-surface-secondary shadow-sm`} aria-hidden="true">
          <span aria-hidden="true" className="absolute -inset-x-[35%] top-[32%] -bottom-1/4 -rotate-12 rounded-t-[48%] bg-gradient-to-br from-primary/30 to-primary-soft" />
          <div className="absolute inset-0">
            {photo ? (
              <LandingImage key={photo} src={photo} alt="" sizes={IMAGE_SIZES} className="object-cover object-[center_26%]" />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-primary"><UserRound size={72} strokeWidth={1.1} aria-hidden="true" /></span>
            )}
          </div>
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-brand-ink/25 to-transparent" />
        </div>

        {/* Back: real data and original localized profile route. */}
        <div
          id={infoId}
          aria-hidden={!flipped}
          inert={!flipped}
          className={`${FACE} flex flex-col justify-between gap-5 border-brand-teal bg-brand-deep bg-gradient-to-br from-brand-teal to-brand-deep px-5 pt-12 pb-5 text-center text-white [transform:rotateY(180deg)] ${flipped ? 'pointer-events-auto' : 'pointer-events-none'}`}
        >
          <div className="flex min-w-0 flex-col items-center gap-2">
            <div className="relative grid size-[76px] shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white/70 bg-brand-mist text-brand-teal" aria-hidden="true">
              {photo ? <LandingImage key={photo} src={photo} alt="" sizes="80px" className="object-cover object-[center_25%]" /> : <UserRound size={35} strokeWidth={1.5} />}
            </div>
            {/* The existing public catalog endpoint returns approved, active providers only. */}
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90"><ShieldCheck size={15} aria-hidden="true" />{copy.verified}</span>
            <h3 className="m-0 text-xl leading-snug font-semibold text-white [overflow-wrap:anywhere]">{provider.fullName}</h3>
            {provider.profession ? <p className="m-0 text-sm leading-relaxed text-white/85 [overflow-wrap:anywhere]">{provider.profession}</p> : null}
          </div>

          <div className="flex items-center justify-center gap-3 border-y border-white/20 py-4">
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-xs leading-relaxed text-white/85 [overflow-wrap:anywhere]">
              <strong className="inline-flex items-center gap-1.5 text-lg font-semibold text-white"><Star size={16} fill="currentColor" className="text-[var(--accent-orange)]" aria-hidden="true" /><span dir="ltr">{ratingFormat.format(provider.ratingAvg)}</span></strong>
              <span>{copy.reviewCount.replace('{count}', numberFormat.format(provider.ratingCount))}</span>
            </div>
            {provider.yearsOfExperience > 0 ? (
              <div className="flex min-w-0 flex-1 items-center justify-center border-s border-white/20 ps-3 text-sm leading-relaxed text-white/90 [overflow-wrap:anywhere]">
                {copy.years.replace('{count}', numberFormat.format(provider.yearsOfExperience))}
              </div>
            ) : null}
          </div>

          <Link
            href={publicProfilePath(provider)}
            tabIndex={flipped ? 0 : -1}
            onFocus={() => setLinkFocused(true)}
            onBlur={() => setLinkFocused(false)}
            className="flex min-h-12 w-full items-center justify-between gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold !text-brand-teal no-underline transition-colors hover:bg-brand-mist focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-orange)] motion-reduce:transition-none"
          >
            {copy.viewProfile}<ArrowRight className="shrink-0 rtl:rotate-180" size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export function LandingProviders({ copy, locale }) {
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState({ locale: null, retry: -1, state: 'loading', providers: [] });
  const current = result.locale === locale && result.retry === retry;
  const state = current ? result.state : 'loading';
  const providers = current ? result.providers : [];
  const numberFormat = new Intl.NumberFormat(locale);
  const ratingFormat = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  useEffect(() => {
    const controller = new AbortController();
    getTopRatedProviders({ signal: controller.signal, locale })
      .then((items) => {
        if (!controller.signal.aborted) {
          setResult({ locale, retry, state: items.length ? 'ready' : 'empty', providers: items });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted && error?.name !== 'AbortError') {
          setResult({ locale, retry, state: 'error', providers: [] });
        }
      });
    return () => controller.abort();
  }, [retry, locale]);

  return (
    <section id="providers" className="tg-section tg-providers tg-refined-providers bg-surface py-20 md:py-16 max-md:py-12" aria-busy={state === 'loading'}>
      <div className="tg-container">
        <div className="tg-section-heading tg-section-heading-with-action mb-12 flex flex-col gap-4 md:flex-row md:items-end md:justify-between max-md:mb-6">
          <div className="max-w-2xl"><h2>{copy.title}</h2><p>{copy.description}</p></div>
          <Link href="/providers" className="tg-button tg-button-outline self-start md:self-auto">{copy.viewAll}</Link>
        </div>

        {state === 'loading' ? (
          <div role="status">
            <span className="sr-only">{copy.loading}</span>
            <div aria-hidden="true" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => <div key={index} className="min-h-[375px] animate-pulse rounded-[22px] border border-line bg-primary-soft motion-reduce:animate-none" />)}
            </div>
          </div>
        ) : null}
        {state === 'error' ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-5" role="alert">
            <p className="text-content-muted">{copy.error}</p>
            <button type="button" className="tg-button tg-button-outline" onClick={() => setRetry((value) => value + 1)}>{copy.retry}</button>
          </div>
        ) : null}
        {state === 'empty' ? <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-content-muted">{copy.empty}</p> : null}
        {state === 'ready' ? (
          <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-6">
            {providers.map((provider) => <ProviderFlipCard key={provider.id} provider={provider} copy={copy} locale={locale} numberFormat={numberFormat} ratingFormat={ratingFormat} />)}
          </div>
        ) : null}
      </div>
    </section>
  );
}
