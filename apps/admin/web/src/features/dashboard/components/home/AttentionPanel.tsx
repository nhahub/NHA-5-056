/**
 * src/features/dashboard/components/home/AttentionPanel.tsx
 * ------------------------------------------------------------------
 * The queues that are waiting on staff, most urgent first. Each row opens the
 * module already filtered to that queue. An empty list says so plainly.
 */

import { CheckCircle2, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'

import { useAdminLocale } from '@/features/services/i18n'
import { cn } from '@/lib/utils'

import type { AttentionModel, Tone } from '../../hooks/useHomeData'
import { formatCount } from '../../lib/display'
import { Panel, PanelHeader } from '../shared/Panel'
import { Placeholder } from '../shared/Placeholder'

const TONE_WELL: Record<Tone, string> = {
  danger: 'bg-destructive/10 text-destructive',
  warning: 'bg-warning text-warning-foreground',
  info: 'bg-info text-info-foreground',
  success: 'bg-success text-success-foreground',
  neutral: 'bg-secondary text-secondary-foreground',
}

interface AttentionPanelProps {
  items: AttentionModel[]
  isLoading: boolean
  className?: string
}

export function AttentionPanel({ items, isLoading, className }: AttentionPanelProps) {
  const { t, locale } = useAdminLocale()

  return (
    <Panel aria-labelledby="attention-title" className={cn('flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <PanelHeader
        titleId="attention-title"
        title={t('Needs your attention', 'بانتظار إجرائك')}
        description={t('Open a queue to work through it.', 'افتح أي قائمة لمتابعتها.')}
      />

      {isLoading ? (
        <div className="mt-5 space-y-3" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <Placeholder key={index} className="h-12 rounded-2xl bg-muted" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-5 flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl bg-success/60 px-6 py-10 text-center">
          <CheckCircle2 aria-hidden="true" className="h-6 w-6 text-success-foreground" />
          <p className="text-sm font-medium">{t('Nothing is waiting on you', 'لا شيء بانتظارك')}</p>
          <p className="max-w-xs text-xs text-muted-foreground">
            {t('New applications, ID checks and top-ups will show up here as they arrive.', 'ستظهر هنا طلبات الانضمام والتحقق من الهويات والشحنات فور وصولها.')}
          </p>
        </div>
      ) : (
        <ul className="-mx-2 mt-3 flex-1 divide-y divide-border/70">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.id}>
                <Link
                  to={item.href}
                  viewTransition
                  className="group flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full', TONE_WELL[item.tone])}>
                    <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
                  </span>
                  <span className="min-w-8 rounded-full bg-foreground px-2.5 py-1 text-center text-xs font-semibold text-background tabular-nums">
                    {formatCount(item.count, locale)}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground rtl:rotate-180"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
