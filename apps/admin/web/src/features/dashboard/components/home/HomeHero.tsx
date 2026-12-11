/**
 * src/features/dashboard/components/home/HomeHero.tsx
 * ------------------------------------------------------------------
 * The opening of Home on the teal sky: who is signed in, how much is waiting
 * for them, the two things they are most likely to do next, and the visit
 * completion card.
 */

import { CalendarCheck2, LayoutDashboard, Plus } from 'lucide-react'
import { Link } from 'react-router'

import { useAdminLocale } from '@/features/services/i18n'
import { useAccess } from '@/hooks/useAccess'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'

import type { HomeData } from '../../hooks/useHomeData'
import { HeroSpotlight } from './HeroSpotlight'
import { Placeholder } from '../shared/Placeholder'

const PILL =
  'inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--primary)] [&_svg]:h-4 [&_svg]:w-4'

export function HomeHero({ data }: { data: HomeData }) {
  const { t } = useAdminLocale()
  const { hasPermission } = useAccess()

  const secondary = hasPermission('balance')
    ? { to: ROUTES.finance.topups, label: t('Record top-up', 'تسجيل شحن رصيد'), icon: Plus }
    : hasPermission('bookings')
      ? { to: ROUTES.bookings, label: t('Review bookings', 'مراجعة الحجوزات'), icon: CalendarCheck2 }
      : null

  return (
    <section
      aria-labelledby="home-greeting"
      className="mx-auto grid max-w-[1400px] gap-10 px-4 pt-28 sm:px-6 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-center lg:gap-12 lg:px-8 lg:pt-32"
    >
      <div className="max-w-2xl text-white">
        <h1
          id="home-greeting"
          className="text-[2.25rem] font-semibold leading-[1.1] tracking-[-0.03em] text-balance sm:text-5xl rtl:leading-[1.25] rtl:tracking-normal"
        >
          {data.firstName ? t(`${data.greeting}, ${data.firstName}`, `${data.greeting}، ${data.firstName}`) : data.greeting}
        </h1>

        {data.isLoading ? (
          <Placeholder className="mt-4 h-5 w-80 max-w-full rounded-md bg-white/20" />
        ) : (
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">{data.summary}</p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link to={ROUTES.dashboard} viewTransition className={cn(PILL, 'bg-foreground text-background hover:bg-foreground/90')}>
            <LayoutDashboard aria-hidden="true" />
            {t('Open dashboard', 'فتح لوحة التحكم')}
          </Link>
          {secondary && (
            <Link
              to={secondary.to}
              viewTransition
              className={cn(
                PILL,
                'bg-card text-foreground hover:bg-card/90',
                'dark:border dark:border-[var(--home-glass-border)] dark:bg-[var(--home-glass)] dark:text-white dark:hover:bg-[var(--home-glass-strong)]',
              )}
            >
              <secondary.icon aria-hidden="true" />
              {secondary.label}
            </Link>
          )}
        </div>
      </div>

      <HeroSpotlight spotlight={data.spotlight} isLoading={data.isLoading} className="lg:justify-self-end" />
    </section>
  )
}
