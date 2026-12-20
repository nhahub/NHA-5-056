/**
 * src/features/dashboard/hooks/useAnalyticsRange.ts
 * ------------------------------------------------------------------
 * The Dashboard's report window, kept in the URL (?range=30d|90d|12m) so a
 * view can be refreshed, bookmarked or shared as it is.
 */

import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

import { isRangeKey, resolveWindow, type RangeKey, type ReportWindow } from '../lib/ranges'

const DEFAULT_RANGE: RangeKey = '30d'

export function useAnalyticsRange(): { range: RangeKey; setRange: (next: RangeKey) => void; window: ReportWindow } {
  const [params, setParams] = useSearchParams()
  const raw = params.get('range')
  const range: RangeKey = isRangeKey(raw) ? raw : DEFAULT_RANGE

  const setRange = useCallback(
    (next: RangeKey) => {
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          if (next === DEFAULT_RANGE) updated.delete('range')
          else updated.set('range', next)
          return updated
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const window = useMemo(() => resolveWindow(range), [range])
  return { range, setRange, window }
}
