/**
 * src/hooks/useSidebarCollapsed.ts
 * ------------------------------------------------------------------
 * Expanded icon rail + navigation panel (~288px) ⇄ icon rail only (~64px).
 * Persisted in localStorage and toggled with Ctrl/Cmd+B.
 */

import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'tabibi-go-console-sidebar'

export const SIDEBAR_WIDTH_EXPANDED = 288
export const SIDEBAR_WIDTH_COLLAPSED = 64

function readStored(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'collapsed'
  } catch {
    return false
  }
}

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(readStored)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? 'collapsed' : 'expanded')
    } catch {
      // Storage can be unavailable (private mode / blocked cookies).
    }
  }, [collapsed])

  const toggle = useCallback(() => setCollapsed((current) => !current), [])

  // Ctrl/Cmd+B mirrors the sidebar toggle button.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'b') return
      event.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggle])

  return { collapsed, toggle, setCollapsed }
}
