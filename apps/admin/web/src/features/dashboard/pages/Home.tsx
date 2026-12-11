/**
 * src/features/dashboard/pages/Home.tsx
 * ------------------------------------------------------------------
 * Home — the staff member's starting point:
 *
 *   sky      greeting, what is waiting, the next two actions, visit completion
 *   row 1    the modules at a glance (2 × 2)      │ bookings / commission chart
 *   row 2    queues that need an action           │ agenda: coming up / activity
 *
 * Deeper analysis lives on the Dashboard (/dashboard); Home only answers
 * "what needs me, and is the platform healthy?".
 */

import { useAdminLocale } from '@/features/services/i18n'
import { cn } from '@/lib/utils'

import { AgendaPanel } from '../components/home/AgendaPanel'
import { AttentionPanel } from '../components/home/AttentionPanel'
import { BookingsTrendCard, type StatusCount } from '../components/home/BookingsTrendCard'
import { HomeHero } from '../components/home/HomeHero'
import { ModuleCard, ModuleCardSkeleton } from '../components/home/ModuleCard'
import { RetryButton } from '../components/shared/Placeholder'
import { useDashboard } from '../hooks/useDashboard'
import { useHomeData } from '../hooks/useHomeData'
import { isUnavailable } from '../types'

export function Home() {
  const { t } = useAdminLocale()
  const data = useHomeData()
  const visitsByStatus = useVisitsByStatus()

  const hasModules = data.isLoading || data.modules.length > 0

  return (
    <div className="relative isolate pb-16">
      {/* The sky: decorative, sized to the hero plus the first row of cards. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] bg-[image:var(--home-sky)] sm:h-[44rem] lg:h-[41rem]" />

      <HomeHero data={data} />

      <div className="mx-auto mt-10 max-w-[1400px] px-4 sm:px-6 lg:mt-14 lg:px-8">
        {data.isError && (
          <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm">
            <span className="text-destructive">
              {t('The latest numbers could not load. What you see may be out of date.', 'تعذر تحميل أحدث الأرقام، وقد تكون المعروضة غير محدّثة.')}
            </span>
            <RetryButton label={t('Try again', 'إعادة المحاولة')} onClick={data.refetch} />
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
          {hasModules && (
            <section
              aria-label={t('Modules at a glance', 'الأقسام في لمحة')}
              className={cn(
                'grid grid-cols-2 content-start gap-3 sm:gap-4 lg:col-span-5 lg:auto-rows-fr lg:content-stretch lg:gap-5',
                '[&>*:last-child:nth-child(odd)]:col-span-2',
              )}
            >
              {data.isLoading
                ? Array.from({ length: 4 }).map((_, index) => <ModuleCardSkeleton key={index} />)
                : data.modules.map((module) => <ModuleCard key={module.id} module={module} />)}
            </section>
          )}

          <BookingsTrendCard visitsByStatus={visitsByStatus} className={hasModules ? 'lg:col-span-7' : 'lg:col-span-12'} />

          <AttentionPanel items={data.attention} isLoading={data.isLoading} className="lg:col-span-5" />

          <AgendaPanel
            agenda={data.agenda}
            activity={data.activity}
            isLoading={data.isLoading}
            isError={data.isError}
            className="lg:col-span-7"
          />
        </div>
      </div>
    </div>
  )
}

/** Open visits by status, for roles that cannot read the reports. */
function useVisitsByStatus(): StatusCount[] | null {
  const { t } = useAdminLocale()
  const { sections } = useDashboard()
  const bookings = sections.bookings
  if (!bookings || isUnavailable(bookings)) return null
  const open = bookings.open
  return [
    { id: 'pending_provider', label: t('Awaiting provider', 'بانتظار مقدم الخدمة'), value: open.pending_provider, color: 'var(--chart-muted)' },
    { id: 'pending_payment', label: t('Awaiting payment', 'بانتظار الدفع'), value: open.pending_payment, color: 'var(--chart-muted)' },
    { id: 'confirmed', label: t('Confirmed', 'مؤكدة'), value: open.confirmed, color: 'var(--chart-open)' },
    { id: 'upcoming', label: t('Upcoming', 'قادمة'), value: open.upcoming, color: 'var(--chart-open)' },
    { id: 'provider_on_the_way', label: t('Provider on the way', 'مقدم الخدمة في الطريق'), value: open.provider_on_the_way, color: 'var(--chart-done)' },
    { id: 'arrived', label: t('Provider arrived', 'وصل مقدم الخدمة'), value: open.arrived, color: 'var(--chart-done)' },
    { id: 'in_progress', label: t('Visit in progress', 'الزيارة جارية'), value: open.in_progress, color: 'var(--chart-done)' },
  ]
}

export default Home
