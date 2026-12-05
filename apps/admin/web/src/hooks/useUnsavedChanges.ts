import { useEffect, useRef } from 'react'

const CONFIRM_MESSAGE = 'You have unsaved changes. Leave this page and discard them?'

function historyIndex(state: unknown): number | null {
  if (!state || typeof state !== 'object' || !('idx' in state)) return null
  return typeof state.idx === 'number' ? state.idx : null
}

/**
 * Guards in-app links, browser back/forward, refresh, and tab close while a form is dirty.
 * BrowserRouter cannot use React Router's data-router blocker, so this uses native navigation events.
 */
export function useUnsavedChanges(isDirty: boolean) {
  const restoringRef = useRef(false)

  useEffect(() => {
    if (!isDirty) return

    const pageUrl = window.location.href
    const pageState = window.history.state as unknown
    const pageIndex = historyIndex(pageState)
    const confirmLeave = () => window.confirm(CONFIRM_MESSAGE)

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }
      const target = event.target
      if (!(target instanceof Element)) return
      const link = target.closest<HTMLAnchorElement>('a[href]')
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return
      const destination = new URL(link.href, window.location.href)
      if (
        destination.origin !== window.location.origin ||
        (destination.pathname === window.location.pathname && destination.search === window.location.search)
      ) {
        return
      }
      if (!confirmLeave()) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    }

    const handlePopState = (event: PopStateEvent) => {
      if (restoringRef.current) {
        restoringRef.current = false
        return
      }
      if (confirmLeave()) return

      // Capture runs before BrowserRouter's listener. Keep it from processing the rejected
      // destination, then return to the original history entry without discarding forward history.
      event.stopImmediatePropagation()
      const destinationIndex = historyIndex(event.state)
      if (pageIndex !== null && destinationIndex !== null && pageIndex !== destinationIndex) {
        restoringRef.current = true
        window.history.go(pageIndex - destinationIndex)
      } else {
        restoringRef.current = false
        window.history.replaceState(pageState, '', pageUrl)
      }
    }

    document.addEventListener('click', handleClick, true)
    window.addEventListener('beforeunload', handleBeforeUnload)
    window.addEventListener('popstate', handlePopState, true)

    return () => {
      document.removeEventListener('click', handleClick, true)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      window.removeEventListener('popstate', handlePopState, true)
    }
  }, [isDirty])
}
