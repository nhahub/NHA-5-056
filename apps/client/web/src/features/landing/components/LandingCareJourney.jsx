import { ArrowRight, CheckCircle2 } from 'lucide-react';

import { Link } from '@/i18n/navigation';

import {
  AUTH_ROUTES,
  INTENT_PROVIDER,
} from '@/features/auth/constants';

import { LANDING_ASSETS } from '../content/assets';
import { LandingImage } from './LandingImage';

export function LandingCareJourney({
  recruitment,
  finalCta,
  imageAlt,
}) {
  const providerHref = {
    pathname: AUTH_ROUTES.register,
    query: {
      intent: INTENT_PROVIDER,
    },
  };

  const arrowClass = `
    shrink-0
    rtl:rotate-180
    motion-safe:transition-transform
    motion-safe:duration-300
    motion-safe:group-hover:translate-x-1
    rtl:motion-safe:group-hover:-translate-x-1
  `;

  return (
    <section
      id="become-provider"
      aria-labelledby="care-journey-title"
      className="
        relative isolate w-full overflow-hidden
        bg-primary-soft text-content
      "
    >
      {/* ====================================
          PROVIDER RECRUITMENT
      ==================================== */}

      <div
        className="
          tg-container relative grid items-center
          gap-10 py-12
          md:grid-cols-2 md:gap-12
          lg:gap-20 lg:pt-20 lg:pb-12
        "
      >
        <article
          className="
            flex min-w-0 flex-col
            items-start gap-5
          "
        >
          <span
            className="
              inline-flex items-center gap-2
              rounded-full border border-primary/20
              bg-surface px-4 py-2
              text-xs font-semibold text-content
              sm:text-sm
            "
          >
            <CheckCircle2
              size={16}
              className="shrink-0 text-primary"
              aria-hidden="true"
            />

            {recruitment.eyebrow}
          </span>

          <h2
            id="care-journey-title"
            className="
              m-0 text-3xl font-semibold
              leading-[1.15] tracking-tight
              md:text-4xl xl:text-5xl
              [text-wrap:balance]
            "
          >
            {recruitment.title}
          </h2>

          <p
            className="
              m-0 max-w-[55ch]
              text-base leading-relaxed
              text-content-secondary
            "
          >
            {recruitment.description}
          </p>

          <ul
            className="
              m-0 flex list-none flex-wrap
              gap-x-6 gap-y-3 p-0
            "
          >
            {recruitment.points.map((point) => (
              <li
                key={point}
                className="
                  flex items-center gap-2
                  text-sm leading-6
                "
              >
                <CheckCircle2
                  size={18}
                  className="shrink-0 text-primary"
                  aria-hidden="true"
                />

                {point}
              </li>
            ))}
          </ul>

          <Link
            href={providerHref}
            className="
              group mt-1 inline-flex min-h-12
              max-w-full items-center justify-center
              gap-4 rounded-full
              bg-primary px-5 py-2.5
              text-sm font-semibold !text-on-primary
              hover:bg-primary-hover
              focus-visible:!outline-2
              focus-visible:!outline-offset-4
              focus-visible:!outline-primary
              motion-safe:transition-colors
              sm:px-6
            "
          >
            {recruitment.cta}

            <ArrowRight
              size={19}
              aria-hidden="true"
              className={arrowClass}
            />
          </Link>
        </article>

        {/* Provider recruitment image */}

        <div
          className="
            group relative isolate
            min-h-[260px] overflow-hidden
            rounded-[28px] rounded-es-[88px]
            bg-surface-secondary
            sm:aspect-[5/4]
            lg:aspect-[5/3]
            lg:rounded-es-[140px]
          "
        >
          <LandingImage
            src={LANDING_ASSETS.recruitment}
            alt={imageAlt.recruitment}
            sizes="(min-width: 768px) 48vw, 100vw"
            className="
              object-cover
              motion-safe:transition-transform
              motion-safe:duration-700
              motion-safe:group-hover:scale-[1.035]
            "
          />
        </div>
      </div>

      {/* ====================================
          FULL-WIDTH CONNECTING WAVE
      ==================================== */}

      <svg
        aria-hidden="true"
        viewBox="0 0 1440 130"
        preserveAspectRatio="none"
        className="
          pointer-events-none -mb-px block
          h-[64px] w-full text-brand-deep
          md:h-[110px]
          rtl:scale-x-[-1]
        "
      >
        <path
          fill="currentColor"
          d="
            M0 112
            C300 112 430 124 690 65
            S1120 0 1440 0
            V130 H0 Z
          "
        />
      </svg>

      {/* ====================================
          PATIENT CALL TO ACTION
      ==================================== */}

      <div
        className="
          relative bg-brand-deep text-white
        "
      >
        <div
          className="
            tg-container relative grid items-center
            gap-10 pt-5 pb-14
            md:grid-cols-2 md:gap-12
            lg:gap-20 lg:pb-20
          "
        >
          <article
            aria-labelledby="care-journey-patient-title"
            className="
              flex min-w-0 flex-col items-start
              gap-5 md:order-2
            "
          >
            <h2
              id="care-journey-patient-title"
              className="
                m-0 text-3xl font-semibold
                leading-[1.15] tracking-tight
                !text-white
                md:text-4xl xl:text-5xl
                [text-wrap:balance]
              "
            >
              {finalCta.title}
            </h2>

            <p
              className="
                m-0 max-w-[50ch]
                text-base leading-relaxed
                !text-white/85
              "
            >
              {finalCta.description}
            </p>

            <a
              href="#providers"
              className="
                group mt-1 inline-flex min-h-12
                max-w-full items-center justify-center
                gap-4 rounded-full
                bg-white px-5 py-2.5
                text-sm font-semibold
                !text-brand-deep
                hover:bg-brand-mist
                focus-visible:!outline-2
                focus-visible:!outline-offset-4
                focus-visible:!outline-white
                motion-safe:transition-colors
                sm:px-6
              "
            >
              {finalCta.cta}

              <ArrowRight
                size={19}
                aria-hidden="true"
                className={arrowClass}
              />
            </a>
          </article>

          {/* Patient healthcare image */}

          <div
            className="
              group relative isolate
              min-h-[260px] overflow-hidden
              rounded-[28px] rounded-se-[88px]
              bg-brand-teal/40
              sm:aspect-[5/4]
              md:order-1
              lg:aspect-[5/3]
              lg:rounded-se-[140px]
            "
          >
            <LandingImage
              src={LANDING_ASSETS.familyCare}
              alt={imageAlt.familyCare}
              sizes="(min-width: 768px) 48vw, 100vw"
              className="
                object-cover
                motion-safe:transition-transform
                motion-safe:duration-700
                motion-safe:group-hover:scale-[1.035]
              "
            />
          </div>
        </div>
      </div>
    </section>
  );
}
