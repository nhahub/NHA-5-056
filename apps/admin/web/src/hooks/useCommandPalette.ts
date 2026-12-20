/**
 * src/hooks/useCommandPalette.ts
 * ------------------------------------------------------------------
 * Ctrl/Cmd+K state for the jump-to-module palette.
 *
 * Lives in `hooks/` (not next to the component that renders it) so both shells
 * — the Home navbar and the dashboard top bar — share one implementation.
 */

import { useEffect, useState } from 'react'

export function useCommandPalette() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return { open, setOpen }
}
