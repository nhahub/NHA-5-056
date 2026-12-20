import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class MockBroadcastChannel {
  static instances: MockBroadcastChannel[] = []

  onmessage: ((event: MessageEvent<unknown>) => void) | null = null
  readonly name: string

  constructor(name: string) {
    this.name = name
    MockBroadcastChannel.instances.push(this)
  }

  postMessage(data: unknown) {
    for (const channel of MockBroadcastChannel.instances) {
      if (channel === this) continue
      queueMicrotask(() => channel.onmessage?.({ data } as MessageEvent<unknown>))
    }
  }

  close() {}
}

function installLockManager() {
  const queue: Array<() => Promise<void>> = []
  let busy = false

  const drain = () => {
    if (busy) return
    const next = queue.shift()
    if (!next) return
    busy = true
    void next().finally(() => {
      busy = false
      drain()
    })
  }

  const request = <T>(
    _name: string,
    optionsOrCallback: LockOptions | LockGrantedCallback<T>,
    callback?: LockGrantedCallback<T>,
  ): Promise<T> => {
    const options = typeof optionsOrCallback === 'function' ? undefined : optionsOrCallback
    const granted = typeof optionsOrCallback === 'function' ? optionsOrCallback : callback!

    return new Promise<T>((resolve, reject) => {
      let cancelled = false
      queue.push(async () => {
        if (cancelled) return
        try {
          resolve(await granted(null))
        } catch (error) {
          reject(error)
        }
      })
      options?.signal?.addEventListener(
        'abort',
        () => {
          cancelled = true
          reject(new DOMException('Lock request aborted', 'AbortError'))
        },
        { once: true },
      )
      drain()
    })
  }

  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request },
  })
}

function token(expirySeconds = Math.floor(Date.now() / 1000) + 300, generation = 1) {
  const payload = btoa(JSON.stringify({ exp: expirySeconds, gen: generation }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
  return `header.${payload}.signature`
}

function refreshResponse(accessToken: string): Response {
  const body = {
    status: 'success',
    token: accessToken,
    data: {
      staff: { id: 'staff-1' },
      session: { _id: 'session-1', generation: 1 },
    },
  }
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(body),
  } as Response
}

const originalBroadcastChannel = Object.getOwnPropertyDescriptor(window, 'BroadcastChannel')
const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks')

beforeEach(() => {
  vi.resetModules()
  MockBroadcastChannel.instances = []
  Object.defineProperty(window, 'BroadcastChannel', {
    configurable: true,
    value: MockBroadcastChannel,
  })
  installLockManager()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  if (originalBroadcastChannel) {
    Object.defineProperty(window, 'BroadcastChannel', originalBroadcastChannel)
  } else {
    Reflect.deleteProperty(window, 'BroadcastChannel')
  }
  if (originalLocks) {
    Object.defineProperty(navigator, 'locks', originalLocks)
  } else {
    Reflect.deleteProperty(navigator, 'locks')
  }
})

describe('refreshAccessToken', () => {
  it('shares one refresh request between concurrent callers in the same tab', async () => {
    const fetchMock = vi.fn().mockResolvedValue(refreshResponse(token()))
    vi.stubGlobal('fetch', fetchMock)
    const api = await import('@/lib/api')

    const [first, second] = await Promise.all([api.refreshAccessToken(), api.refreshAccessToken()])

    expect(first.token).toBe(second.token)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(api.getAccessToken()).toBe(first.token)
  })

  it('shares one rotation between simultaneous tabs and cancels the waiting lock', async () => {
    let resolveFetch!: (response: Response) => void
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const firstTab = await import('@/lib/api')
    const secondTab = await import('@/lib/api')

    const firstRefresh = firstTab.refreshAccessToken()
    const secondRefresh = secondTab.refreshAccessToken()
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    resolveFetch(refreshResponse(token()))

    const [first, second] = await Promise.all([firstRefresh, secondRefresh])

    expect(first.token).toBe(second.token)
    expect(firstTab.getAccessToken()).toBe(first.token)
    expect(secondTab.getAccessToken()).toBe(second.token)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('reuses a newer broadcast token but rotates when the rejected token is still current', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(refreshResponse(token(undefined, 1)))
      .mockResolvedValueOnce(refreshResponse(token(undefined, 2)))
    vi.stubGlobal('fetch', fetchMock)
    const api = await import('@/lib/api')

    const current = await api.refreshAccessToken()
    const recovered = await api.refreshAccessToken('older-token')
    expect(recovered.token).toBe(current.token)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const rotated = await api.refreshAccessToken(current.token)
    expect(rotated.token).not.toBe(current.token)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(api.getAccessToken()).toBe(rotated.token)
  })

  it('never reuses a broadcast response after an explicit login or logout token change', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(refreshResponse(token()))
      .mockResolvedValueOnce(refreshResponse(token()))
    vi.stubGlobal('fetch', fetchMock)
    const api = await import('@/lib/api')

    await api.refreshAccessToken()
    api.setAccessToken('new-login-token')
    await api.refreshAccessToken()

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does not persist refresh responses to web storage', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(refreshResponse(token())))
    const api = await import('@/lib/api')

    await api.refreshAccessToken()

    expect(setItem).not.toHaveBeenCalled()
  })
})

function jsonResponse(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) } as Response
}

describe('refresh failures', () => {
  it('keeps the server code of a refused refresh and calls it a refusal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(401, { message: 'Your session expired after inactivity.', code: 'SESSION_IDLE' })),
    )
    const api = await import('@/lib/api')

    const error = await api.refreshAccessToken().catch((caught: unknown) => caught)

    expect(error).toMatchObject({ statusCode: 401, code: 'SESSION_IDLE' })
    expect(api.isSessionRefusal(error)).toBe(true)
    expect(api.isSessionRefusal({ statusCode: 502 })).toBe(false)
    expect(api.isSessionRefusal(new TypeError('Failed to fetch'))).toBe(false)
  })

  it('does not sign out when the refresh behind an expired request gets no answer', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Your access token has expired.' }))
      .mockResolvedValueOnce(jsonResponse(502, {}))
    vi.stubGlobal('fetch', fetchMock)
    const api = await import('@/lib/api')
    const onUnauthorized = vi.fn()
    api.setUnauthorizedHandler(onUnauthorized)

    await expect(api.api.getMe()).rejects.toMatchObject({ statusCode: 502 })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('signs out, with the refusal, when the server refuses that refresh', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Your access token has expired.' }))
      .mockResolvedValueOnce(jsonResponse(401, { message: 'Ended', code: 'SESSION_REUSED' }))
    vi.stubGlobal('fetch', fetchMock)
    const api = await import('@/lib/api')
    const onUnauthorized = vi.fn()
    api.setUnauthorizedHandler(onUnauthorized)

    await expect(api.api.getMe()).rejects.toMatchObject({ statusCode: 401 })
    expect(onUnauthorized).toHaveBeenCalledWith(expect.objectContaining({ code: 'SESSION_REUSED' }))
  })

  it('renews a shared token that is close to expiry when the scheduled refresh asks for a longer lifetime', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(refreshResponse(token(Math.floor(Date.now() / 1000) + 60, 1)))
      .mockResolvedValueOnce(refreshResponse(token(undefined, 2)))
    vi.stubGlobal('fetch', fetchMock)
    const api = await import('@/lib/api')

    await api.refreshAccessToken()
    await api.refreshAccessToken() // 60 s left: still reused by default
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await api.refreshAccessToken(undefined, { minLifetimeMs: 90_000 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await api.refreshAccessToken(undefined, { minLifetimeMs: 90_000 }) // fresh 5-minute token: reused
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
