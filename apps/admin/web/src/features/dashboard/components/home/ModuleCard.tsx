/**
 * src/features/dashboard/components/home/ModuleCard.tsx
 * ------------------------------------------------------------------
 * One module at a glance: what it holds ("38 / 55"), and the one thing about
 * it that matters right now, coloured by urgency. The whole card opens the
 * module — filtered to the queue when there is one.
 */

import { Link } from 'react-router'

import { cn } from '@/lib/utils'

import type { ModuleCardModel, Tone } from '../../hooks/useHomeData'
import { Panel } from '../shared/Panel'
import { Placeholder } from '../shared/Placeholder'

const TONE_TEXT: Record<Tone, string> = {
  success: 'text-success-foreground',
  warning: 'text-warning-foreground',
  danger: 'text-destructive',
  info: 'text-info-foreground',
  neutral: 'text-muted-foreground',
}

const TONE_DOT: Record<Tone, string> = {
  success: 'bg-success-foreground',
  warning: 'bg-warning-foreground',
  danger: 'bg-destructive',
  info: 'bg-info-foreground',
  neutral: 'bg-muted-foreground',
}

export function ModuleCard({ module }: { module: ModuleCardModel }) {
  const Icon = module.icon
  return (
    <Link
      to={module.href}
      viewTransition
      className="group block h-full rounded-[1.4rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Panel as="article" className="flex h-full min-h-[9.5rem] flex-col p-4 transition-colors group-hover:border-primary/35 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="max-w-[11rem] text-sm font-medium leading-snug text-foreground/85">{module.title}</h3>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors group-hover:border-primary/40 group-hover:text-primary sm:h-9 sm:w-9">
            <Icon aria-hidden="true" className="h-4 w-4" />
          </span>
        </div>

        <p className="mt-auto pt-5 tabular-nums">
          <span className="text-2xl font-semibold leading-none tracking-[-0.02em] sm:text-[1.75rem]">{module.value}</span>
          {module.total && <span className="ms-1.5 text-base font-medium text-muted-foreground sm:text-lg">/ {module.total}</span>}
        </p>

        <p className={cn('mt-2 flex items-start gap-1.5 text-xs font-medium leading-snug max-sm:min-h-[2.6em]', TONE_TEXT[module.status.tone])}>
          <span aria-hidden="true" className={cn('mt-[0.3rem] h-1.5 w-1.5 shrink-0 rounded-full', TONE_DOT[module.status.tone])} />
          <span className="line-clamp-2">{module.status.text}</span>
        </p>
      </Panel>
    </Link>
  )
}

export function ModuleCardSkeleton() {
  return (
    <Panel as="div" className="flex min-h-[9.5rem] flex-col p-4 sm:p-5" aria-hidden="true">
      <div className="flex items-start justify-between">
        <Placeholder className="h-4 w-24 rounded-md bg-muted" />
        <Placeholder className="h-9 w-9 rounded-full bg-muted" />
      </div>
      <Placeholder className="mt-auto h-7 w-28 rounded-md bg-muted" />
      <Placeholder className="mt-3 h-3 w-32 rounded-md bg-muted" />
    </Panel>
  )
}
