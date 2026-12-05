
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/DataTableCard.tsx
 * ------------------------------------------------------------------
 * The wide "recent records" card from the reference: title, search field and a
 * status filter, then rows with a drag affordance, a selection checkbox, the
 * record name plus an icon tile, metadata chips, an overlapping avatar stack,
 * a progress ring, a date pill and a lifecycle status pill.
 *
 * Every cell renders real API fields (BookingListItem) — nothing is invented.
 * Under 1024px the table scrolls horizontally and the first column stays put.
 */

import { useMemo, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { AlertCircle, Filter, GripVertical, Inbox, Search } from 'lucide-react'
import { Link } from 'react-router'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

import { AvatarStack } from './AvatarStack'
import { StatusPill } from './StatusPill'

export interface DataTableRow {
  id: string
  /** Primary record name (e.g. the patient). */
  name: string
  /** Secondary line under the name (e.g. the service). */
  subtitle: string
  /** Small tile icon — the record's "kind". */
  icon: LucideIcon
  /** Short metadata chips (service, source, payment…). */
  chips: string[]
  /** People involved, for the overlapping avatar stack. */
  people: string[]
  /** 0-100 lifecycle completion. */
  progress: number
  /** Pre-formatted date/relative label shown in the date pill. */
  dueLabel: string
  /** Raw lifecycle value; the pill derives its tone from `statusTone()`. */
  status: string
}

interface DataTableCardProps {
  title: string
  description?: string
  rows: DataTableRow[]
  /** Where the row name links to (the module that owns the records). */
  rowHref: string
  searchPlaceholder?: string
  isLoading?: boolean
  isError?: boolean
  emptyLabel?: string
  className?: string
}

/** Progress ring for the lifecycle column. Token colours only. */
function ProgressRing({ value }: { value: number }) {
  const {text:adminText}=useAdminTextLocale()
  const clamped = Math.min(Math.max(value, 0), 100)
  const radius = 9
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - clamped / 100)

  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 -rotate-90">
        <circle cx="12" cy="12" r={radius} fill="none" strokeWidth="3" className="stroke-border" />
        <circle
          cx="12"
          cy="12"
          r={radius}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-primary"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="text-xs font-semibold tabular-nums">{clamped}%</span>
      <span className="sr-only">{adminText("complete")}</span>
    </span>
  )
}

export function DataTableCard({
  title,
  description,
  rows,
  rowHref,
  searchPlaceholder = 'Search records…',
  isLoading = false,
  isError = false,
  emptyLabel = 'No records to show yet.',
  className,
}: DataTableCardProps) {
  const { text: adminText } = useAdminTextLocale()

  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState<string[]>([])

  // Real filter options: only the lifecycles actually present in the data.
  const statusOptions = useMemo(() => {
    const unique = Array.from(new Set(rows.map((row) => row.status)))
    return [{ value: 'all', label: 'All statuses' }].concat(
      unique.map((value) => ({ value, label: value })),
    )
  }, [rows])

  const visibleRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (status !== 'all' && row.status !== status) return false
      if (!needle) return true
      return (
        row.name.toLowerCase().includes(needle) ||
        row.subtitle.toLowerCase().includes(needle) ||
        row.chips.some((chip) => chip.toLowerCase().includes(needle))
      )
    })
  }, [rows, query, status])

  const allVisibleSelected =
    visibleRows.length > 0 && visibleRows.every((row) => selected.includes(row.id))

  const toggleAll = () => {
    setSelected(allVisibleSelected ? [] : visibleRows.map((row) => row.id))
  }

  return (
    <Card className={cn('rounded-2xl', className)}>
      <CardHeader className="gap-4 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-[15px]">{title}</CardTitle>
            {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-9 rounded-full ps-9 text-xs"
              />
            </div>

            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-9 w-auto min-w-[132px] rounded-full text-xs" aria-label={adminText("Filter by status")}>
                <span className="flex items-center gap-1.5">
                  <Filter aria-hidden="true" className="h-3.5 w-3.5" />
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent align="end">
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value} className="text-xs">
                    {option.value === 'all' ? option.label : option.label.replace(/_/g, ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-0 pb-2">
        {isLoading && (
          <div className="space-y-2 px-6">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 rounded-xl" />
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <p className="mx-6 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-3 text-xs text-destructive">
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />{adminText("Could not load recent records.")}</p>
        )}

        {!isLoading && !isError && visibleRows.length === 0 && (
          <div className="mx-6 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center">
            <Inbox aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
            <p className="text-sm font-medium">
              {rows.length === 0 ? emptyLabel : adminText("Nothing matches your filters")}
            </p>
            <p className="text-xs text-muted-foreground">
              {rows.length === 0
                ? adminText("Records appear here as soon as they are created.")
                : adminText("Try a different search term or status.")}
            </p>
          </div>
        )}

        {!isLoading && !isError && visibleRows.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-8 ps-6">
                  <span className="sr-only">{adminText("Reorder")}</span>
                </TableHead>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allVisibleSelected}
                    onCheckedChange={toggleAll}
                    aria-label={allVisibleSelected ? adminText("Deselect all rows") : adminText("Select all rows")}
                  />
                </TableHead>
                <TableHead className="sticky start-0 z-10 min-w-[200px] bg-card">{adminText("Record")}</TableHead>
                <TableHead className="min-w-[160px]">{adminText("Details")}</TableHead>
                <TableHead className="min-w-[110px]">{adminText("People")}</TableHead>
                <TableHead className="min-w-[110px]">{adminText("Progress")}</TableHead>
                <TableHead className="min-w-[130px]">{adminText("Scheduled")}</TableHead>
                <TableHead className="pe-6 text-end">{adminText("Status")}</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {visibleRows.map((row) => {
                const Icon = row.icon
                const isSelected = selected.includes(row.id)

                return (
                  <TableRow key={row.id} data-state={isSelected ? 'selected' : undefined}>
                    <TableCell className="ps-6">
                      <GripVertical
                        aria-hidden="true"
                        className="h-4 w-4 cursor-grab text-muted-foreground/60"
                      />
                    </TableCell>

                    <TableCell>
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          setSelected((current) =>
                            checked
                              ? [...current, row.id]
                              : current.filter((id) => id !== row.id),
                          )
                        }
                        aria-label={adminText("Select {p0}", {p0: String(row.name)})}
                      />
                    </TableCell>

                    <TableCell className="sticky start-0 z-10 bg-card">
                      <div className="flex items-center gap-3">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                          <Icon aria-hidden="true" className="h-4 w-4" />
                        </span>
                        <Link
                          to={rowHref}
                          className="min-w-0 rounded-sm text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          <span className="block truncate">{row.name}</span>
                          <span className="block truncate text-xs font-normal text-muted-foreground">
                            {row.subtitle}
                          </span>
                        </Link>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        {row.chips.slice(0, 2).map((chip) => (
                          <span
                            key={chip}
                            className="inline-flex max-w-[120px] items-center truncate rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                          >
                            {chip}
                          </span>
                        ))}
                        {row.chips.length > 2 && (
                          <span className="text-[11px] font-medium text-muted-foreground">
                            +{row.chips.length - 2}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <AvatarStack names={row.people} max={3} />
                    </TableCell>

                    <TableCell>
                      <ProgressRing value={row.progress} />
                    </TableCell>

                    <TableCell>
                      <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
                        {row.dueLabel}
                      </span>
                    </TableCell>

                    <TableCell className="pe-6 text-end">
                      <StatusPill value={row.status} />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
