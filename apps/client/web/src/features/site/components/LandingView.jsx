import { HeartPulse, House, PersonStanding, ShieldCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { AUTH_ROUTES, INTENT_PROVIDER } from '@/features/auth/constants';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

const accentTags = {
  accent: (chunks) => <span className="site-accent">{chunks}</span>,
};

const SERVICE_ICONS = {
  nursing: HeartPulse,
  physio: PersonStanding,
  checkup: House,
};

export async function LandingView({ locale }) {
  const t = await getTranslations({ locale, namespace: 'public' });

  return (
    <main id="main" className="mx-auto w-full max-w-[1120px] px-4 pt-8 pb-20 sm:px-6 lg:pt-12">
      <section className="site-hero px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
        <p className="text-sm font-semibold tracking-wide text-white/80">{t('hero.eyebrow')}</p>
        <h1 className="mt-3 max-w-[18ch] text-[34px] leading-[1.15] font-semibold text-balance text-white sm:text-[48px]">
          {t.rich('hero.title', accentTags)}
        </h1>
        <p className="mt-4 max-w-[46ch] text-base leading-7 text-white/80 sm:text-lg">{t('hero.body')}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/services" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
            {t('hero.primary')}
          </Link>
          <Link
            href={{ pathname: AUTH_ROUTES.register, query: { intent: INTENT_PROVIDER } }}
            className={cn(buttonVariants({ variant: 'ghost', size: 'md' }), 'text-white hover:bg-white/10 hover:text-white')}
          >
            {t('hero.secondary')}
          </Link>
        </div>
      </section>

      <section className="mt-14 max-w-[68ch]">
        <h2 className={cn('text-2xl font-semibold', tokens.text)}>{t('about.title')}</h2>
        <p className={cn('mt-3 text-base leading-7', tokens.textSecondary)}>{t('about.body')}</p>
      </section>

      <section id="services" className="mt-14 scroll-mt-24">
        <h2 className={cn('text-2xl font-semibold', tokens.text)}>{t('services.title')}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {['nursing', 'physio', 'checkup'].map((key) => {
            const Icon = SERVICE_ICONS[key];
            return (
              <li key={key} className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
                <span className={cn('flex size-10 items-center justify-center rounded-full', tokens.fillBrandSoft, tokens.textBrand)}>
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <h3 className={cn('mt-4 text-base font-semibold', tokens.text)}>{t(`services.${key}.title`)}</h3>
                <p className={cn('mt-2 text-sm leading-6', tokens.textSecondary)}>{t(`services.${key}.body`)}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="how" className="mt-14 scroll-mt-24">
        <h2 className={cn('text-2xl font-semibold', tokens.text)}>{t('how.title')}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((step) => (
            <li key={step} className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
              <p className={cn('text-sm font-semibold tabular-nums', tokens.textBrand)}>{step}</p>
              <h3 className={cn('mt-2 text-base font-semibold', tokens.text)}>{t(`how.step${step}.title`)}</h3>
              <p className={cn('mt-2 text-sm leading-6', tokens.textSecondary)}>{t(`how.step${step}.body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="faq" className="mt-14 max-w-[68ch] scroll-mt-24">
        <h2 className={cn('text-2xl font-semibold', tokens.text)}>{t('faq.title')}</h2>
        <dl className="mt-6 flex flex-col gap-5">
          {[1, 2, 3, 4].map((item) => (
            <div key={item}>
              <dt className={cn('text-base font-semibold', tokens.text)}>{t(`faq.q${item}.q`)}</dt>
              <dd className={cn('mt-1.5 text-sm leading-6', tokens.textSecondary)}>{t(`faq.q${item}.a`)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="contact" className={cn('mt-14 scroll-mt-24 rounded-2xl border p-6 sm:p-8', tokens.surface, tokens.border)}>
        <div className="flex items-start gap-3">
          <ShieldCheck aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textBrand)} />
          <div>
            <h2 className={cn('text-xl font-semibold', tokens.text)}>{t('contact.title')}</h2>
            <p className={cn('mt-2 text-sm leading-6', tokens.textSecondary)}>{t('contact.body')}</p>
            <p className={cn('mt-3 text-sm', tokens.text)}>
              <span className={tokens.textMuted}>{t('contact.emailLabel')}: </span>
              <a href="mailto:hello@tabibigo.com" className={cn(tokens.inkLink, 'font-medium')} dir="ltr">
                hello@tabibigo.com
              </a>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
