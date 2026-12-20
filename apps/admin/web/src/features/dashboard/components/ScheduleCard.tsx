
import { getAdminLocale, adminMessage, useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/ScheduleCard.tsx
 * ------------------------------------------------------------------
 * Timeline card for the coming assessments: rounded gradient event pills with
 * avatar stacks and a round "+" affordance. Data comes from the real dashboard
 * sections (assessments.upcoming + services.upcomingExams).
 */

import { memo } from 'react'
import { AlertCircle, CalendarPlus, Plus } from 'lucide-react'
import { Link } from 'react-router'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

import { AvatarStack } from './AvatarStack'

export type ScheduleEventKind = 'interview' | 'exam'

export interface ScheduleEvent {
  id: string
  title: string
  subtitle: string
  kind: ScheduleEventKind
  /** ISO timestamp of the appointment. */
  startsAt: string
  /** People involved (provider plus, where known, the service). */
  participants: string[]
  href?: string
}

interface ScheduleCardProps {
  title?: string
  description?: string
  events: ScheduleEvent[]
  isLoading?: boolean
  isError?: boolean
  /** Where the round "+" goes (the module that creates these items). */
  addHref?: string
  addLabel: string
  className?: string
}

const KIND_GRADIENT: Record<ScheduleEventKind, string> = {
  interview:
    'bg-[linear-gradient(120deg,var(--chart-5),var(--chart-1)_70%)] text-primary-foreground',
  exam: 'bg-[linear-gradient(120deg,var(--chart-2),var(--chart-3)_80%)] text-primary-foreground',
}


function timeLabel(iso: string): string {
  const date = new Date(iso)
  if (isNaN(date.getTime())) return '--:--'
  return date.toLocaleTimeString(getAdminLocale() === 'ar' ? 'ar-EG' : 'en-US', {timeZone:'Africa/Cairo',  hour: '2-digit', minute: '2-digit', hour12: false })
}

function dayLabel(iso: string): string {
  const date = new Date(iso)
  if (isNaN(date.getTime())) return adminMessage('Unscheduled')

  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setTime(today.getTime() + 86400000)

  const sameDay = (a: Date, b: Date) => a.toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'}) === b.toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'})
  if (sameDay(date, today)) return adminMessage('Today')
  if (sameDay(date, tomorrow)) return adminMessage('Tomorrow')
  return new Intl.DateTimeFormat(getAdminLocale() === 'ar' ? 'ar-EG' : 'en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'Africa/Cairo'}).format(date)
}

export const ScheduleCard = memo(function ScheduleCard({
  title = 'Assessment schedule',
  description = 'Next 7 days',
  events,
  isLoading = false,
  isError = false,
  addHref,
  addLabel,
  className,
}: ScheduleCardProps) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <Card className={cn('flex flex-col rounded-2xl', className)}>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-4">
        <div className="min-w-0">
          <CardTitle className="text-[15px]">{title}</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        {addHref && <Link
          to={addHref}
          aria-label={addLabel}
          title={addLabel}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
        </Link>}
      </CardHeader>

      <CardContent className="flex-1">
        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-16 rounded-2xl" />
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <p className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-3 text-xs text-destructive">
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />{adminText("Could not load the schedule.")}</p>
        )}

        {!isLoading && !isError && events.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-4 text-center">
            <CalendarPlus aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
            <p className="text-sm font-medium">{adminText("No assessments scheduled")}</p>
            <p className="text-xs text-muted-foreground">{adminText("Interviews and exams booked by providers will appear here.")}</p>
          </div>
        )}

        {!isLoading && !isError && events.length > 0 && (
          <ol className="space-y-4">
            {events.map((event, index) => {
              const previous = index > 0 ? events[index - 1] : null
              const showDay = !previous || dayLabel(previous.startsAt) !== dayLabel(event.startsAt)
              return (
                <li key={event.id} className="space-y-3">
                  {showDay && (
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                      {dayLabel(event.startsAt)}
                    </p>
                  )}
                  <div className="flex items-start gap-3">
                    <span className="w-11 shrink-0 pt-2 text-xs font-semibold tabular-nums text-muted-foreground">
                      {timeLabel(event.startsAt)}
                    </span>
                    <article
                      className={cn(
                        'min-w-0 flex-1 rounded-2xl px-3.5 py-3 shadow-sm',
                        KIND_GRADIENT[event.kind],
                      )}
                    >
                      <p className="truncate text-sm font-semibold">{event.href ? <Link to={event.href} className="underline-offset-2 hover:underline focus-visible:underline">{event.title}</Link> : event.title}</p>
                      <p className="truncate text-[11px] opacity-80">{event.subtitle}</p>
                      <div className="mt-2.5">
                        <AvatarStack names={event.participants} max={3} />
                      </div>
                    </article>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  )
})
