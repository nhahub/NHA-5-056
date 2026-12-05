/**
 * src/hooks/useMotion.ts
 * ------------------------------------------------------------------
 * Motion helpers that respect the user's OS-level "reduce motion" preference.
 *
 * - `usePrefersReducedMotion` reports the live preference.
 * - `useCountUp` animates a number towards its target (KPI count-up) and jumps
 *   straight to the value when motion is reduced.
 */

import { useEffect, useRef, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

function readPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(QUERY).matches
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(readPreference)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(QUERY)
    const onChange = () => setReduced(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return reduced
}

/**
 * Ease a displayed number towards `target`. Restarts from the last rendered
 * value (not from zero) so a background refetch never rewinds the count-up.
 */
export function useCountUp(target: number, duration = 600): number {
  const reduced = usePrefersReducedMotion()
  const fromRef = useRef(0)
  const [value, setValue] = useState(() => (readPreference() ? target : 0))

  useEffect(() => {
    if (reduced) {
      fromRef.current = target
      return
    }

    const from = fromRef.current
    let frame = 0
    const start = performance.now()

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const next = from + (target - from) * eased
      setValue(next)
      if (progress < 1) {
        frame = requestAnimationFrame(tick)
      } else {
        fromRef.current = target
      }
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration, reduced])

  return reduced ? target : value
}
