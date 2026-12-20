/**
 * Page reload and token refresh: only a refusal from the server signs the person out (and the sign-in screen says
 * why); a server that does not answer never does.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'

function token(generation = 1) {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 300, gen: generation }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
  return `header.${payload}.signature`
}

function jsonResponse(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) } as Response
}

const staff = { id: 'staff-1', name: 'Owner', email: 'owner@example.com', role: 'owner', permissions: [], mfaEnabled: true }
const sessionInfo = {
  _id: 'session-1',
  generation: 2,
  createdAt: new Date().toISOString(),
  lastUsedAt: new Date().toISOString(),
}
const refreshed = (generation = 2) =>
  jsonResponse(200, { status: 'success', token: token(generation), data: { staff, session: sessionInfo } })
const refused = (code: string, message = 'Refused') => jsonResponse(401, { status: 'fail', message, code })
const unavailable = () => jsonResponse(502, {})

type FetchStep = Response | Error
let steps: FetchStep[]
let fetchMock: ReturnType<typeof vi.fn>

function refreshCalls() {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))
}

async function renderApp() {
  const { AuthProvider } = await import('@/contexts/AuthContext')
  const { AuthEntry, AuthGate } = await import('@/components/auth/AuthGate')

  function Dashboard() {
    return <p>dashboard</p>
  }

  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<AuthEntry />} />
          <Route
            path="/"
            element={
              <AuthGate>
                <Dashboard />
              </AuthGate>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

// Let queued promises and the given amount of (fake) time run
async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ shouldAdvanceTime: true })
  window.sessionStorage.clear()
  window.localStorage.clear()
  steps = []
  fetchMock = vi.fn(async () => {
    const next = steps.shift()
    if (!next) throw new Error('unexpected request')
    if (next instanceof Error) throw next
    return next
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('page reload', () => {
  it('keeps the session when the server answers after a moment of downtime', async () => {
    steps = [unavailable(), new TypeError('Failed to fetch'), refreshed()]
    await renderApp()

    await flush(4000)

    expect(await screen.findByText('dashboard')).toBeInTheDocument()
    expect(refreshCalls()).toHaveLength(3)
  })

  it('shows a retry screen, not the sign-in form, while the server does not answer', async () => {
    steps = Array.from({ length: 6 }, () => unavailable())
    await renderApp()

    await flush(11_000)

    expect(await screen.findByText("Can't reach the server")).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /sign in/i })).not.toBeInTheDocument()

    steps.push(refreshed())
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    await flush(0)
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
  })

  it('explains why the session ended when the server refuses it', async () => {
    steps = [refused('SESSION_IDLE', 'Your session expired after inactivity. Please log in again.')]
    await renderApp()

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('You were signed out after a period without activity.')
    expect(refreshCalls()).toHaveLength(1)
  })

  it('says nothing on a first visit without a session', async () => {
    steps = [refused('NO_REFRESH_TOKEN')]
    await renderApp()

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('tells a person who was signed in that the browser did not keep the sign-in cookie', async () => {
    window.sessionStorage.setItem('tabibi_admin_signed_in', '1')
    steps = [refused('NO_REFRESH_TOKEN')]
    await renderApp()

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Your browser did not keep your sign-in.')
  })
})

// The scheduled refresh runs every 4 minutes (access tokens last 5)
const SCHEDULED_REFRESH_MS = 4 * 60 * 1000

describe('token refresh while signed in', () => {
  it('keeps the session when the scheduled refresh gets no answer, and tries again shortly', async () => {
    steps = [refreshed(2)]
    await renderApp()
    expect(await screen.findByText('dashboard')).toBeInTheDocument()

    steps.push(unavailable())
    await flush(SCHEDULED_REFRESH_MS)
    expect(refreshCalls()).toHaveLength(2)
    expect(screen.getByText('dashboard')).toBeInTheDocument()

    steps.push(refreshed(3))
    await flush(15_000)
    expect(refreshCalls()).toHaveLength(3)
    expect(screen.getByText('dashboard')).toBeInTheDocument()
  })

  it('signs out with the reason when the server refuses the refresh', async () => {
    steps = [refreshed(2)]
    await renderApp()
    expect(await screen.findByText('dashboard')).toBeInTheDocument()

    steps.push(refused('SESSION_REUSED'))
    await flush(SCHEDULED_REFRESH_MS)

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('this sign-in was used from another place')
    expect(window.sessionStorage.getItem('tabibi_admin_signed_in')).toBeNull()
  })

  it('renews a token close to expiry and reports recent use of the page, but nothing before any input', async () => {
    steps = [refreshed(2)]
    await renderApp()
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
    const firstHeaders = refreshCalls()[0][1].headers as Record<string, string>
    expect(firstHeaders['X-Admin-Idle-Seconds']).toBeUndefined()

    await flush(SCHEDULED_REFRESH_MS - 30_000)
    fireEvent.keyDown(window, { key: 'a' })
    steps.push(refreshed(3))
    await flush(30_000)

    expect(refreshCalls()).toHaveLength(2)
    const idle = Number((refreshCalls()[1][1].headers as Record<string, string>)['X-Admin-Idle-Seconds'])
    expect(idle).toBeGreaterThanOrEqual(29)
    expect(idle).toBeLessThanOrEqual(31)
  })
})
