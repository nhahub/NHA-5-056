/**
 * src/features/dashboard/components/home/AgendaPanel.tsx
 * ------------------------------------------------------------------
 * What is coming up (interviews and exams in the next 7 days) and, for the
 * owner, what just happened (the latest audited actions) — one card with two
 * tabs instead of two more blocks on the page.
 */

import { useState } from 'react'
import { CalendarDays, CalendarOff, ClipboardCheck, Stethoscope, UserRoundCheck } from 'lucide-react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { Link } from 'react-router'

import { useAdminLocale } from '@/features/services/i18n'
import { useAccess } from '@/hooks/useAccess'
import { getInitials } from '@/lib/format'
import { getRoleAvatarClasses } from '@/lib/roleIdentity'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'
import { ROLE_LABELS } from '@/types/enums'

import type { ActivityModel, AgendaModel } from '../../hooks/useHomeData'
import { formatAgendaDay, formatClock, formatRelative } from '../../lib/display'
import { Panel } from '../shared/Panel'
import { Placeholder } from '../shared/Placeholder'

interface AgendaPanelProps {
  agenda: AgendaModel[]
  activity: ActivityModel[] | null
  isLoading: boolean
  isError: boolean
  className?: string
}

type AgendaTab = 'upcoming' | 'activity'

const TRIGGER =
  'whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[0_1px_2px_rgb(7_32_39/0.12)] dark:data-[state=active]:bg-accent'
const CONTENT = 'mt-4 flex-1 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function AgendaPanel({ agenda, activity, isLoading, isError, className }: AgendaPanelProps) {
  const { t, text } = useAdminLocale()
  const { hasPermission } = useAccess()
  const [tab, setTab] = useState<AgendaTab>('upcoming')

  const showActivity = activity !== null
  const viewAll =
    tab === 'activity'
      ? { to: ROUTES.auditLogs, label: t('Audit logs', 'سجل التدقيق') }
      : hasPermission('services')
        ? { to: ROUTES.practicalAssessments, label: t('All assessments', 'كل التقييمات') }
        : hasPermission('providers')
          ? { to: ROUTES.providers, label: t('Applications', 'طلبات الانضمام') }
          : null

  return (
    <Panel aria-labelledby="agenda-title" className={cn('flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <TabsPrimitive.Root value={tab} onValueChange={(value) => setTab(value as AgendaTab)} className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h2 id="agenda-title" className="text-[15px] font-semibold tracking-tight">
              {t('Agenda', 'الأجندة')}
            </h2>
            {showActivity && (
              <TabsPrimitive.List className="inline-flex items-center rounded-full bg-muted p-1 dark:bg-secondary" aria-label={t('Agenda view', 'عرض الأجندة')}>
                <TabsPrimitive.Trigger value="upcoming" className={TRIGGER}>
                  {t('Coming up', 'القادم')}
                </TabsPrimitive.Trigger>
                <TabsPrimitive.Trigger value="activity" className={TRIGGER}>
                  {t('Recent activity', 'آخر النشاط')}
                </TabsPrimitive.Trigger>
              </TabsPrimitive.List>
            )}
          </div>
          {viewAll && (
            <Link to={viewAll.to} viewTransition className="text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {viewAll.label}
            </Link>
          )}
        </div>

        <TabsPrimitive.Content value="upcoming" className={CONTENT}>
          {isLoading ? (
            <RowsSkeleton />
          ) : isError ? (
            <p role="alert" className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {t('The schedule could not load. Refresh the page to try again.', 'تعذر تحميل المواعيد. حدّث الصفحة للمحاولة مرة أخرى.')}
            </p>
          ) : agenda.length === 0 ? (
            <EmptyState
              icon={CalendarOff}
              title={t('Nothing scheduled this week', 'لا توجد مواعيد هذا الأسبوع')}
              body={t('Interviews and exams for the next 7 days will appear here.', 'ستظهر هنا المقابلات والامتحانات المقررة خلال الأيام السبعة القادمة.')}
            />
          ) : (
            <ul className="space-y-2.5">
              {agenda.map((item) => (
                <AgendaRow key={item.id} item={item} />
              ))}
            </ul>
          )}
        </TabsPrimitive.Content>

        {showActivity && (
          <TabsPrimitive.Content value="activity" className={CONTENT}>
            {activity.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title={t('No recent activity', 'لا يوجد نشاط حديث')}
                body={t('Approvals, top-ups and other staff actions will appear here.', 'ستظهر هنا الموافقات والشحنات وغيرها من إجراءات الفريق.')}
              />
            ) : (
              <ul className="divide-y divide-border/70">
                {activity.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3 first:pt-1">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-semibold',
                        item.actorRole ? getRoleAvatarClasses(item.actorRole) : 'bg-secondary text-secondary-foreground',
                      )}
                    >
                      {getInitials(item.actorName ?? '?')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.label}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.actorName ?? t('System', 'النظام')}
                        {item.actorRole && t(`, ${text(ROLE_LABELS[item.actorRole])}`, `، ${text(ROLE_LABELS[item.actorRole])}`)}
                      </p>
                    </div>
                    <RelativeTime iso={item.createdAt} />
                  </li>
                ))}
              </ul>
            )}
          </TabsPrimitive.Content>
        )}
      </TabsPrimitive.Root>
    </Panel>
  )
}

function AgendaRow({ item }: { item: AgendaModel }) {
  const { t, locale } = useAdminLocale()
  const Icon = item.kind === 'interview' ? UserRoundCheck : item.id.startsWith('exam-') ? Stethoscope : ClipboardCheck

  return (
    <li>
      <Link
        to={item.href}
        viewTransition
        className="group flex items-center gap-3 rounded-2xl border border-border/70 bg-background/60 p-3 transition-colors hover:border-primary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-background/30"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground">
          <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{item.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{item.subtitle}</span>
        </span>
        <span
          className={cn(
            'hidden shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium sm:inline-flex',
            item.kind === 'interview' ? 'bg-info text-info-foreground' : 'bg-secondary text-secondary-foreground ring-1 ring-border',
          )}
        >
          {item.kind === 'interview' ? t('Interview', 'مقابلة') : t('Exam', 'امتحان')}
        </span>
        <span className="w-[5.5rem] shrink-0 text-end">
          <span className="block text-sm font-semibold tabular-nums">{formatClock(item.startsAt, locale)}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{formatAgendaDay(item.startsAt, locale)}</span>
        </span>
      </Link>
    </li>
  )
}

function RelativeTime({ iso }: { iso: string }) {
  const { locale } = useAdminLocale()
  return (
    <time dateTime={iso} className="shrink-0 text-xs text-muted-foreground">
      {formatRelative(iso, locale)}
    </time>
  )
}

function EmptyState({ icon: Icon, title, body }: { icon: typeof CalendarOff; title: string; body: string }) {
  return (
    <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-6 py-8 text-center">
      <Icon aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-xs text-xs text-muted-foreground">{body}</p>
    </div>
  )
}

function RowsSkeleton() {
  return (
    <div className="space-y-2.5" aria-hidden="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <Placeholder key={index} className="h-16 rounded-2xl bg-muted" />
      ))}
    </div>
  )
}
