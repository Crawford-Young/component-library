import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  createFeedbackCapture,
  getFeedbackCapture,
  installFeedbackCapture,
  openScreenshotWindow,
  type FeedbackCaptureTarget,
} from './capture'
import { REDACTED } from './redact'

const XHR_UNSENT = 0
const XHR_OPENED = 1
const XHR_DONE = 4

/** A WeakRef as these tests read it: the repo's lib stops at ES2020. */
interface WeakTarget {
  deref(): object | undefined
}

/** An XHR whose `open` / `send` throw and stringify as the native ones do. */
class FakeXhr extends EventTarget {
  status = 0
  readyState = 0
  responseType = ''
  responseText = ''
  readonly calls: unknown[][] = []
  private state: 'unsent' | 'opened' | 'sent' = 'unsent'

  open(...args: unknown[]): void {
    this.calls.push(['open', ...args])
    // Native open converts both arguments to strings, then rejects an invalid method before it
    // changes any state. A successful one ends any request in flight without a loadend and
    // resets the response (status 0).
    const method = String(args[0])
    String(args[1])
    if (method.includes(' ')) throw new DOMException(`'${method}' is not a valid HTTP method.`)
    this.state = 'opened'
    this.readyState = XHR_OPENED
    this.status = 0
  }

  send(...args: unknown[]): void {
    this.calls.push(['send', ...args])
    if (this.state !== 'opened') throw new DOMException("The object's state must be OPENED.")
    this.state = 'sent'
  }

  abort(): void {
    this.calls.push(['abort'])
    // Native abort ends a request in flight with a loadend at DONE (status 0), then resets the
    // XHR to UNSENT; at DONE it only resets, firing nothing.
    const inFlight = this.state === 'sent' && this.readyState !== XHR_DONE
    this.state = 'unsent'
    this.status = 0
    if (inFlight) {
      this.readyState = XHR_DONE
      this.dispatchEvent(new Event('loadend'))
    }
    this.readyState = XHR_UNSENT
  }

  finish(status: number, body = '', responseType = ''): void {
    this.status = status
    this.responseText = body
    this.responseType = responseType
    this.readyState = XHR_DONE
    this.dispatchEvent(new Event('loadend'))
  }
}

interface Harness {
  readonly target: FeedbackCaptureTarget
  readonly fetchMock: ReturnType<typeof vi.fn>
  readonly errorMock: ReturnType<typeof vi.fn>
  readonly warnMock: ReturnType<typeof vi.fn>
  readonly Xhr: typeof FakeXhr
  readonly clock: { t: number }
}

function makeHarness(): Harness {
  // A fresh subclass per harness so prototype patches never leak between tests.
  class Xhr extends FakeXhr {}
  const fetchMock = vi.fn()
  const errorMock = vi.fn()
  const warnMock = vi.fn()
  const clock = { t: Date.UTC(2026, 11, 6, 12, 0, 0) }
  const target: FeedbackCaptureTarget = {
    fetch: fetchMock as unknown as typeof fetch,
    XMLHttpRequest: Xhr,
    console: { error: errorMock, warn: warnMock },
    location: { href: 'https://app.example.com/week/2026-12-06?token=abc&view=grid#x' },
    navigator: { userAgent: 'TestAgent/1.0' },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 2,
  }
  return { target, fetchMock, errorMock, warnMock, Xhr, clock }
}

const NOOP = (): void => undefined

function capture(h: Harness, extra: { limit?: number; bodyLimit?: number } = {}) {
  return createFeedbackCapture({ target: h.target, now: () => h.clock.t, ...extra })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createFeedbackCapture — fetch', () => {
  it('records method, redacted path, status and duration; never headers or bodies', async () => {
    const h = makeHarness()
    h.fetchMock.mockImplementation(async () => {
      h.clock.t += 42
      return new Response('ok', { status: 200 })
    })
    const c = capture(h)
    c.install()

    const res = await h.target.fetch!('/api/items?apiKey=k&page=2', {
      method: 'post',
      headers: { Authorization: 'Bearer secret', Cookie: 'sid=1' },
      body: JSON.stringify({ password: 'hunter2' }),
    })

    expect(await res.text()).toBe('ok')
    expect(h.fetchMock).toHaveBeenCalledTimes(1)
    const [entry] = c.snapshot().network
    expect(entry).toEqual({
      method: 'POST',
      path: `/api/items?apiKey=${REDACTED}&page=2`,
      status: 200,
      durationMs: 42,
      startedAt: '2026-12-06T12:00:00.000Z',
    })
    expect(JSON.stringify(c.snapshot())).not.toMatch(/hunter2|secret|sid=1/)
  })

  it('reads method and URL from a Request and a URL object', async () => {
    const h = makeHarness()
    h.fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    const c = capture(h)
    c.install()

    await h.target.fetch!(new Request('https://api.example.com/a?secret=1', { method: 'DELETE' }))
    await h.target.fetch!(new URL('https://api.example.com/b'))

    expect(c.snapshot().network.map((e) => [e.method, e.path])).toEqual([
      ['DELETE', `/a?secret=${REDACTED}`],
      ['GET', '/b'],
    ])
  })

  it('keeps a truncated, scrubbed response body for error statuses', async () => {
    const h = makeHarness()
    h.fetchMock.mockResolvedValue(
      new Response('{"error":"nope","access_token":"abc"}' + 'x'.repeat(50), { status: 500 }),
    )
    const c = capture(h, { bodyLimit: 45 })
    c.install()

    const res = await h.target.fetch!('/api/fail')

    expect(res.status).toBe(500)
    // The caller still gets an unread body.
    expect(res.bodyUsed).toBe(false)
    await vi.waitFor(() => expect(c.snapshot().network[0]?.errorBody).toBeDefined())
    const body = c.snapshot().network[0]?.errorBody
    expect(body).toContain(`"access_token":"${REDACTED}"`)
    expect(body).toContain('[truncated')
  })

  it('leaves the error body out when the clone cannot be read', async () => {
    const h = makeHarness()
    const broken = new Response('x', { status: 503 })
    vi.spyOn(broken, 'clone').mockReturnValue({
      text: () => Promise.reject(new Error('locked')),
    } as unknown as Response)
    h.fetchMock.mockResolvedValue(broken)
    const c = capture(h)
    c.install()

    await h.target.fetch!('/api/down')
    await new Promise((r) => setTimeout(r, 0))

    expect(c.snapshot().network[0]).not.toHaveProperty('errorBody')
    expect(c.snapshot().network[0]?.status).toBe(503)
  })

  it('records a network failure as status null and rethrows', async () => {
    const h = makeHarness()
    h.fetchMock.mockRejectedValue(new TypeError('Failed to fetch token=abc'))
    const c = capture(h)
    c.install()

    await expect(h.target.fetch!('/api/x')).rejects.toThrow('Failed to fetch')
    expect(c.snapshot().network[0]).toMatchObject({
      status: null,
      errorBody: `TypeError: Failed to fetch token=${REDACTED}`,
    })
  })

  it('records a non-Error rejection too', async () => {
    const h = makeHarness()
    h.fetchMock.mockRejectedValue('offline')
    const c = capture(h)
    c.install()

    await expect(h.target.fetch!('/api/x')).rejects.toBe('offline')
    expect(c.snapshot().network[0]?.errorBody).toBe('offline')
  })

  it('caps long URLs, data: URIs and methods so one request cannot fail the report', async () => {
    const h = makeHarness()
    h.fetchMock.mockResolvedValue(new Response(null, { status: 200 }))
    h.target.location = { href: `https://app.example.com/a?q=${'z'.repeat(20_000)}` }
    const c = capture(h)
    c.install()

    await h.target.fetch!(`/search?q=${'y'.repeat(50_000)}`)
    await h.target.fetch!(`data:text/plain;base64,${'QUJD'.repeat(10_000)}`)
    await h.target.fetch!('/m', { method: 'X'.repeat(10_000) })

    const { route, network } = c.snapshot()
    const FIELD_MAX = 8000
    expect(route.length).toBeLessThan(FIELD_MAX)
    expect(route).toMatch(/^\/a\?q=z+… \[truncated \d+ chars\]$/)
    expect(network[0]?.path.length).toBeLessThan(FIELD_MAX)
    expect(network[0]?.path).toMatch(/… \[truncated \d+ chars\]$/)
    expect(network[1]?.path).toBe('data:text/plain;… [40023 chars]')
    expect(network[2]?.method.length).toBeLessThan(FIELD_MAX)
    expect(network[2]?.method).toMatch(/^X+… \[truncated \d+ chars\]$/)
  })

  it('keeps only the newest `limit` entries', async () => {
    const h = makeHarness()
    h.fetchMock.mockImplementation(async () => new Response(null, { status: 200 }))
    const c = capture(h, { limit: 3 })
    c.install()

    for (const n of [1, 2, 3, 4, 5]) await h.target.fetch!(`/r/${n}`)

    expect(c.snapshot().network.map((e) => e.path)).toEqual(['/r/3', '/r/4', '/r/5'])
  })
})

describe('createFeedbackCapture — XHR', () => {
  it('records method, redacted path, status and duration without the request body', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('put', 'https://api.example.com/save?password=pw&id=7', true)
    xhr.send('{"password":"hunter2"}')
    h.clock.t += 15
    xhr.finish(201, 'created')

    expect(xhr.calls).toEqual([
      ['open', 'put', 'https://api.example.com/save?password=pw&id=7', true],
      ['send', '{"password":"hunter2"}'],
    ])
    expect(c.snapshot().network).toEqual([
      {
        method: 'PUT',
        path: `/save?password=${REDACTED}&id=7`,
        status: 201,
        durationMs: 15,
        startedAt: '2026-12-06T12:00:00.000Z',
      },
    ])
  })

  it('keeps a scrubbed body for text error responses only', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const text = new h.Xhr()
    text.open('GET', new URL('https://x.test/a'))
    text.send()
    text.finish(404, 'missing Bearer abc', 'text')

    const blob = new h.Xhr()
    blob.open('GET', '/b')
    blob.send()
    blob.finish(500, 'ignored', 'blob')

    const [first, second] = c.snapshot().network
    expect(first?.errorBody).toBe(`missing Bearer ${REDACTED}`)
    expect(second).not.toHaveProperty('errorBody')
  })

  it('records a failed request (status 0) as status null with a network error note', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/c')
    xhr.send()
    xhr.finish(0)

    expect(c.snapshot().network[0]).toMatchObject({ status: null, errorBody: 'network error' })
  })

  it('ignores send on an XHR that was never opened', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    expect(() => xhr.send()).toThrow("The object's state must be OPENED.")
    xhr.finish(200)

    expect(c.snapshot().network).toEqual([])
  })

  it('records a request cancelled by a re-open as a network error, as abort() would (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/first')
    xhr.send()
    h.clock.t += 3
    // Native open ends the first request without a loadend; its listener must not outlive it.
    xhr.open('POST', '/second')
    xhr.send('body')
    h.clock.t += 5
    xhr.finish(500, 'second failed', 'text')
    // A stale listener would also finish an entry here.
    xhr.dispatchEvent(new Event('loadend'))

    expect(c.snapshot().network).toEqual([
      {
        method: 'GET',
        path: '/first',
        status: null,
        durationMs: 3,
        startedAt: '2026-12-06T12:00:00.000Z',
        errorBody: 'network error',
      },
      {
        method: 'POST',
        path: '/second',
        status: 500,
        durationMs: 5,
        startedAt: '2026-12-06T12:00:00.003Z',
        errorBody: 'second failed',
      },
    ])
  })

  it('leaves a finished request as recorded when its XHR is opened again (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/one')
    xhr.send()
    xhr.finish(200)
    xhr.open('GET', '/two')
    xhr.send()
    xhr.finish(404, 'missing', 'text')

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/one', 200, undefined],
      ['/two', 404, 'missing'],
    ])
  })

  it('keeps a request in flight when the re-open throws (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/kept')
    xhr.send()
    expect(() => xhr.open('BAD METHOD', '/thrown')).toThrow('is not a valid HTTP method')
    xhr.finish(404, 'gone', 'text')

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/kept', 404, 'gone'],
    ])
  })

  it('keeps a finished request’s outcome when an earlier load listener re-opens (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    // Registered before send, so it runs ahead of the capture's own loadend listener.
    xhr.addEventListener('loadend', () => xhr.open('GET', '/retry'), { once: true })
    xhr.open('GET', '/flaky')
    xhr.send()
    xhr.finish(503, 'try again', 'text')
    xhr.send()
    xhr.finish(200)

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/flaky', 503, 'try again'],
      ['/retry', 200, undefined],
    ])
  })

  it('ignores the stale loadend Chromium fires after a re-send from onload (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/first')
    xhr.send()
    // `load` fires at DONE with the first response; the app retries from its onload.
    xhr.status = 200
    xhr.readyState = XHR_DONE
    xhr.open('GET', '/retry')
    xhr.send()
    // Chromium then delivers the first request's loadend, at OPENED with status 0 ...
    xhr.dispatchEvent(new Event('loadend'))
    // ... and the retry's own loadend at DONE.
    xhr.finish(500, 'retry failed', 'text')

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/first', 200, undefined],
      ['/retry', 500, 'retry failed'],
    ])
  })

  it('keeps the response of a request aborted once DONE, from onload or readystatechange (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()
    const removed = vi.spyOn(h.Xhr.prototype, 'removeEventListener')

    // From onload: Chromium then delivers the request's loadend at UNSENT, status 0.
    const onload = new h.Xhr()
    onload.open('GET', '/onload')
    onload.send()
    onload.status = 200
    onload.readyState = XHR_DONE
    onload.abort()
    onload.dispatchEvent(new Event('loadend'))
    // From readystatechange at DONE: no load or loadend follows at all.
    const rsc = new h.Xhr()
    rsc.open('GET', '/rsc')
    rsc.send()
    rsc.status = 503
    rsc.responseText = 'busy'
    rsc.readyState = XHR_DONE
    rsc.abort()

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/onload', 200, undefined],
      ['/rsc', 503, 'busy'],
    ])
    // Both loadend listeners are gone.
    expect(removed.mock.calls.filter(([type]) => type === 'loadend')).toHaveLength(2)
  })

  it('settles on a loadend at UNSENT or DONE, skipping only one at OPENED (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    // A request in flight aborted: its loadend arrives at DONE with status 0.
    const inFlight = new h.Xhr()
    inFlight.open('GET', '/in-flight')
    inFlight.send()
    inFlight.abort()
    // A native abort the patch never saw (a reference taken before install), from onload: the
    // genuine loadend then arrives at UNSENT and settles the entry, status 0 as a network error.
    const unseen = new h.Xhr()
    unseen.open('GET', '/unseen')
    unseen.send()
    unseen.status = 200
    unseen.readyState = XHR_DONE
    FakeXhr.prototype.abort.call(unseen)
    unseen.dispatchEvent(new Event('loadend'))
    // Its listener is gone: a later loadend changes nothing.
    unseen.finish(500, 'late', 'text')

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/in-flight', null, 'network error'],
      ['/unseen', null, 'network error'],
    ])
  })

  it('patches no abort on an XHR prototype without one', () => {
    const h = makeHarness()
    class NoAbortXhr extends FakeXhr {}
    Object.defineProperty(NoAbortXhr.prototype, 'abort', { value: undefined, writable: true })
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: NoAbortXhr } })
    const release = c.install()
    expect(NoAbortXhr.prototype.abort).toBeUndefined()

    const xhr = new NoAbortXhr()
    xhr.open('GET', '/plain')
    xhr.send()
    xhr.finish(204)
    release()

    expect(NoAbortXhr.prototype.abort).toBeUndefined()
    expect(c.snapshot().network.map((e) => [e.path, e.status])).toEqual([['/plain', 204]])
  })

  it('skips an abort it cannot replace, still patching and restoring the rest (#482)', () => {
    const nativeAbort = FakeXhr.prototype.abort
    const descriptors: PropertyDescriptor[] = [
      { value: nativeAbort, writable: false, configurable: true },
      { get: () => nativeAbort, configurable: true },
    ]
    for (const descriptor of descriptors) {
      const h = makeHarness()
      class FixedAbortXhr extends FakeXhr {}
      Object.defineProperty(FixedAbortXhr.prototype, 'abort', descriptor)
      const { open, send } = FixedAbortXhr.prototype
      const target = { ...h.target, XMLHttpRequest: FixedAbortXhr }
      const c = capture({ ...h, target })

      let release = NOOP
      expect(() => {
        release = c.install()
      }).not.toThrow()
      expect(c.isInstalled()).toBe(true)
      expect(target.fetch).not.toBe(h.fetchMock)
      expect(FixedAbortXhr.prototype.open).not.toBe(open)
      expect(FixedAbortXhr.prototype.send).not.toBe(send)
      expect(FixedAbortXhr.prototype.abort).toBe(nativeAbort)

      const xhr = new FixedAbortXhr()
      xhr.open('GET', '/kept')
      xhr.send()
      xhr.finish(500, 'failed', 'text')
      xhr.abort()
      target.console.warn('kept')

      expect(() => release()).not.toThrow()
      expect(c.isInstalled()).toBe(false)
      expect(target.fetch).toBe(h.fetchMock)
      expect(target.console.warn).toBe(h.warnMock)
      expect(FixedAbortXhr.prototype.open).toBe(open)
      expect(FixedAbortXhr.prototype.send).toBe(send)
      expect(FixedAbortXhr.prototype.abort).toBe(nativeAbort)
      expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
        ['/kept', 500, 'failed'],
      ])
      expect(c.snapshot().console.map((e) => e.message)).toEqual(['kept'])
    }
  })

  it('replaces an accessor abort through its setter and skips one whose getter throws (#482)', () => {
    const nativeAbort = FakeXhr.prototype.abort
    let current = nativeAbort
    const assigned: unknown[] = []
    const shapes: { readonly label: string; readonly descriptor: PropertyDescriptor }[] = [
      {
        label: 'throwing getter',
        descriptor: {
          get(): never {
            throw new Error('abort getter from the app')
          },
          configurable: true,
        },
      },
      {
        label: 'getter and setter',
        descriptor: {
          get: () => current,
          set(value: typeof nativeAbort) {
            assigned.push(value)
            current = value
          },
          configurable: true,
        },
      },
    ]
    for (const { label, descriptor } of shapes) {
      const h = makeHarness()
      class AccessorXhr extends FakeXhr {}
      Object.defineProperty(AccessorXhr.prototype, 'abort', descriptor)
      const { open, send } = AccessorXhr.prototype
      const target = { ...h.target, XMLHttpRequest: AccessorXhr }
      const c = capture({ ...h, target })

      let release = NOOP
      expect(() => {
        release = c.install()
      }, label).not.toThrow()
      expect(c.isInstalled(), label).toBe(true)
      expect(target.fetch, label).not.toBe(h.fetchMock)
      expect(AccessorXhr.prototype.open, label).not.toBe(open)
      expect(AccessorXhr.prototype.send, label).not.toBe(send)
      const xhr = new AccessorXhr()
      xhr.open('GET', '/accessor')
      xhr.send()
      xhr.finish(500, 'failed', 'text')
      release()

      expect(c.isInstalled(), label).toBe(false)
      expect(target.fetch, label).toBe(h.fetchMock)
      expect(AccessorXhr.prototype.open, label).toBe(open)
      expect(AccessorXhr.prototype.send, label).toBe(send)
      expect(
        c.snapshot().network.map((e) => [e.path, e.status]),
        label,
      ).toEqual([['/accessor', 500]])
    }
    // The setter got the patch, then the original back.
    expect(assigned).toHaveLength(2)
    expect(assigned[0]).not.toBe(nativeAbort)
    expect(assigned[1]).toBe(nativeAbort)
    expect(current).toBe(nativeAbort)
  })

  it('applies no patch at all when one cannot be installed, throwing as before (#482)', () => {
    const h = makeHarness()
    class FrozenXhr extends FakeXhr {}
    Object.freeze(FrozenXhr.prototype)
    const target = { ...h.target, XMLHttpRequest: FrozenXhr }
    const c = capture({ ...h, target })
    expect(() => c.install()).toThrow(TypeError)
    expect(c.isInstalled()).toBe(false)
    expect(target.fetch).toBe(h.fetchMock)
    expect(target.console.warn).toBe(h.warnMock)

    // Only send fixed: open was already patched, and is put back.
    const h2 = makeHarness()
    class FixedSendXhr extends FakeXhr {}
    const { open } = FixedSendXhr.prototype
    Object.defineProperty(FixedSendXhr.prototype, 'send', {
      value: FakeXhr.prototype.send,
      writable: false,
      configurable: true,
    })
    const target2 = { ...h2.target, XMLHttpRequest: FixedSendXhr }
    const c2 = capture({ ...h2, target: target2 })
    expect(() => c2.install()).toThrow(TypeError)
    expect(c2.isInstalled()).toBe(false)
    expect(FixedSendXhr.prototype.open).toBe(open)
    expect(target2.fetch).toBe(h2.fetchMock)
  })

  /** An XHR class whose `abort` setter throws from its `throwOn`-th assignment on. */
  function throwingAbortSetter(throwOn: number): typeof FakeXhr {
    class SetterXhr extends FakeXhr {}
    let current = FakeXhr.prototype.abort
    let assignments = 0
    Object.defineProperty(SetterXhr.prototype, 'abort', {
      get: () => current,
      set(value: typeof current) {
        assignments += 1
        if (assignments >= throwOn) throw new Error('abort setter from the app')
        current = value
      },
      configurable: true,
    })
    return SetterXhr
  }

  it('undoes every other patch when one undo throws during a failed install (#482)', () => {
    const h = makeHarness()
    const SetterXhr = throwingAbortSetter(2)
    const { open, send } = SetterXhr.prototype
    const target = { ...h.target, XMLHttpRequest: SetterXhr }
    Object.defineProperty(target.console, 'warn', { value: h.warnMock, writable: false })
    const c = capture({ ...h, target })

    // The install's own error wins over the rollback's.
    expect(() => c.install()).toThrow(TypeError)
    expect(c.isInstalled()).toBe(false)
    expect(target.fetch).toBe(h.fetchMock)
    expect(SetterXhr.prototype.open).toBe(open)
    expect(SetterXhr.prototype.send).toBe(send)
    // Restored after the throwing abort undo.
    expect(target.console.error).toBe(h.errorMock)
    expect(target.console.warn).toBe(h.warnMock)
  })

  it('undoes every other patch when one undo throws on release, then rethrows (#482)', () => {
    const h = makeHarness()
    const SetterXhr = throwingAbortSetter(2)
    const { open, send } = SetterXhr.prototype
    const target = { ...h.target, XMLHttpRequest: SetterXhr }
    const c = capture({ ...h, target })

    const release = c.install()
    expect(() => release()).toThrow('abort setter from the app')
    expect(c.isInstalled()).toBe(false)
    expect(target.fetch).toBe(h.fetchMock)
    expect(SetterXhr.prototype.open).toBe(open)
    expect(SetterXhr.prototype.send).toBe(send)
    expect(target.console.error).toBe(h.errorMock)
    expect(target.console.warn).toBe(h.warnMock)

    // A later install patches afresh (abort, whose setter now always throws, left alone).
    const again = c.install()
    expect(c.isInstalled()).toBe(true)
    expect(target.console.error).not.toBe(h.errorMock)
    expect(() => again()).not.toThrow()
    expect(target.console.error).toBe(h.errorMock)
  })

  it('never throws out of a re-open when removing its loadend listener throws (#482)', () => {
    const h = makeHarness()
    class NoRemoveXhr extends FakeXhr {
      removeEventListener(): void {
        throw new Error('removeEventListener from the app')
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: NoRemoveXhr } })
    c.install()
    const xhr = new NoRemoveXhr()
    xhr.open('GET', '/first')
    xhr.send()
    expect(() => xhr.open('GET', '/second')).not.toThrow()
    xhr.send()
    xhr.finish(500, 'second failed', 'text')
    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/first', null, 'network error'],
      ['/second', 500, 'second failed'],
    ])
  })

  it('calls native abort or open even when reading the finished request throws (#482)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()
    const xhrs = [new h.Xhr(), new h.Xhr()]
    for (const xhr of xhrs) {
      xhr.open('GET', '/odd')
      xhr.send()
      xhr.readyState = XHR_DONE
      Object.defineProperty(xhr, 'status', {
        get(): number {
          throw new Error('status getter from the app')
        },
        set: NOOP,
      })
    }
    const [aborted, reopened] = xhrs

    expect(() => aborted.abort()).not.toThrow()
    expect(() => reopened.open('GET', '/next')).not.toThrow()

    expect(aborted.calls.map((call) => call[0])).toEqual(['open', 'send', 'abort'])
    expect(reopened.calls.map((call) => call[0])).toEqual(['open', 'send', 'open'])
  })

  /**
   * A fresh XHR class whose send fires `loadstart` inside it, as a native asynchronous send does
   * (fresh per test, so one test's prototype patches never reach another's).
   */
  function loadstartXhr(): typeof FakeXhr {
    return class LoadstartXhr extends FakeXhr {
      send(...args: unknown[]): void {
        super.send(...args)
        this.dispatchEvent(new Event('loadstart'))
      }
    }
  }

  /** Runs `listener` on the XHR's first loadstart only (a nested send fires another). */
  function onFirstLoadstart(xhr: FakeXhr, listener: () => void): void {
    let ran = false
    xhr.addEventListener('loadstart', () => {
      if (ran) return
      ran = true
      listener()
    })
  }

  it('closes a request re-opened from loadstart and records the new one (#490)', () => {
    const h = makeHarness()
    const LoadstartXhr = loadstartXhr()
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: LoadstartXhr } })
    c.install()

    // Re-opened and sent again inside the outer send's loadstart.
    const nested = new LoadstartXhr()
    onFirstLoadstart(nested, () => {
      h.clock.t += 2
      nested.open('GET', '/ls2')
      nested.send()
    })
    nested.open('GET', '/ls1')
    nested.send()
    h.clock.t += 5
    nested.finish(500, 'second failed', 'text')
    // Re-opened inside loadstart, sent once the outer send returned.
    const later = new LoadstartXhr()
    onFirstLoadstart(later, () => later.open('GET', '/later2'))
    later.open('GET', '/later1')
    later.send()
    later.send()
    later.finish(404, 'missing', 'text')

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody, e.durationMs])).toEqual([
      ['/ls1', null, 'network error', 2],
      ['/ls2', 500, 'second failed', 5],
      ['/later1', null, 'network error', 0],
      ['/later2', 404, 'missing', 0],
    ])
  })

  it('keeps the oldest entry in a full buffer when a send throws (#490 review)', () => {
    const h = makeHarness()
    const c = capture(h, { limit: 1 })
    c.install()

    const kept = new h.Xhr()
    kept.open('GET', '/r/kept')
    kept.send()
    kept.finish(200)
    // A second send on a finished XHR throws, as the native one does; its entry must not have
    // pushed the kept one out.
    expect(() => kept.send()).toThrow("The object's state must be OPENED.")

    expect(c.snapshot().network.map((e) => [e.path, e.status])).toEqual([['/r/kept', 200]])
  })

  it('leaves the nested request current when a send throws after loadstart (#490)', () => {
    const h = makeHarness()
    class ThrowAfterLoadstartXhr extends loadstartXhr() {
      sends = 0
      /** The first (outer) send throws once its loadstart listeners have run. */
      send(...args: unknown[]): void {
        const outer = this.sends === 0
        this.sends += 1
        super.send(...args)
        if (outer) throw new DOMException('send failed after loadstart')
      }
    }
    // A limit of 1: the nested request's entry evicts the outer one before the outer send throws.
    const c = capture(
      { ...h, target: { ...h.target, XMLHttpRequest: ThrowAfterLoadstartXhr } },
      { limit: 1 },
    )
    c.install()

    const xhr = new ThrowAfterLoadstartXhr()
    onFirstLoadstart(xhr, () => {
      xhr.open('GET', '/nested')
      xhr.send()
    })
    xhr.open('GET', '/outer')
    expect(() => xhr.send()).toThrow('send failed after loadstart')
    xhr.finish(500, 'nested failed', 'text')

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody])).toEqual([
      ['/nested', 500, 'nested failed'],
    ])
  })

  it('keeps the newest evicted entry when a send throws after a nested send (#490 review)', () => {
    const h = makeHarness()
    class ThrowAfterLoadstartXhr extends loadstartXhr() {
      sends = 0
      /** The outer send throws once its loadstart listeners have run. */
      send(...args: unknown[]): void {
        const outer = this.sends === 0
        this.sends += 1
        super.send(...args)
        if (outer) throw new DOMException('send failed after loadstart')
      }
    }
    const c = capture(
      { ...h, target: { ...h.target, XMLHttpRequest: ThrowAfterLoadstartXhr } },
      { limit: 2 },
    )
    c.install()
    for (const path of ['/x0', '/x1']) {
      const done = new ThrowAfterLoadstartXhr()
      done.sends = 1
      done.open('GET', path)
      done.send()
      done.finish(200)
    }

    const xhr = new ThrowAfterLoadstartXhr()
    onFirstLoadstart(xhr, () => {
      xhr.open('GET', '/nested')
      xhr.send()
    })
    xhr.open('GET', '/outer')
    expect(() => xhr.send()).toThrow('send failed after loadstart')
    xhr.finish(201)

    expect(c.snapshot().network.map((e) => [e.path, e.status])).toEqual([
      ['/x1', 200],
      ['/nested', 201],
    ])
  })

  it('never brings back a cleared entry when a send throws (#490 review)', () => {
    const h = makeHarness()
    const c = capture(h, { limit: 2 })
    c.install()
    for (const path of ['/a', '/b', '/c']) {
      const done = new h.Xhr()
      done.open('GET', path)
      done.send()
      done.finish(200)
    }
    c.clear()

    const xhr = new h.Xhr()
    xhr.open('GET', '/after-clear')
    xhr.send()
    expect(() => xhr.send()).toThrow("The object's state must be OPENED.")

    expect(c.snapshot().network.map((e) => [e.path, e.status])).toEqual([['/after-clear', null]])
  })

  it('records a request sent through a patch an app kept after release (#486 review)', () => {
    const h = makeHarness()
    const c = capture(h)
    const release = c.install()
    const { open, send } = h.Xhr.prototype
    release()

    const xhr = new h.Xhr()
    open.call(xhr, 'GET', '/later')
    send.call(xhr)
    xhr.finish(503)

    expect(c.snapshot().network.map((e) => [e.path, e.status])).toEqual([['/later', 503]])
  })

  it('closes a request re-opened by a native open saved before install (#486)', () => {
    const h = makeHarness()
    const nativeOpen = h.Xhr.prototype.open
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/first')
    xhr.send()
    h.clock.t += 3
    nativeOpen.call(xhr, 'GET', '/second')
    xhr.send()
    h.clock.t += 5
    xhr.finish(500, 'second failed', 'text')

    // The second request's method and URL are unknown to the capture, so it records nothing
    // rather than the first open's (#496).
    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody, e.durationMs])).toEqual([
      ['/first', null, 'network error', 3],
    ])
  })

  it('closes a request a native open superseded when the next send ends inside it (#486)', () => {
    const h = makeHarness()
    /** Sends synchronously once `syncStatus` is set: loadend fires inside the native send. */
    class SyncXhr extends FakeXhr {
      syncStatus: number | undefined
      send(...args: unknown[]): void {
        super.send(...args)
        if (this.syncStatus !== undefined) this.finish(this.syncStatus, 'sync failed', 'text')
      }
    }
    const nativeOpen = SyncXhr.prototype.open
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: SyncXhr } })
    c.install()

    const xhr = new SyncXhr()
    xhr.open('GET', '/first')
    xhr.send()
    h.clock.t += 3
    nativeOpen.call(xhr, 'GET', '/sync')
    xhr.syncStatus = 500
    xhr.send()

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody, e.durationMs])).toEqual([
      ['/first', null, 'network error', 3],
    ])
  })

  it('records a send after a saved native open under neither open (#496)', () => {
    const h = makeHarness()
    const nativeOpen = h.Xhr.prototype.open
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/first')
    xhr.send()
    xhr.finish(200)
    nativeOpen.call(xhr, 'POST', '/second')
    xhr.send()
    xhr.finish(500, 'second failed', 'text')
    // A patched open after it is recorded as usual.
    xhr.open('PUT', '/third')
    xhr.send()
    xhr.finish(201)

    expect(c.snapshot().network.map((e) => [e.method, e.path, e.status])).toEqual([
      ['GET', '/first', 200],
      ['PUT', '/third', 201],
    ])
  })

  /** Throws from send while `failing`; `done` first ends the request, as a failed sync one does. */
  function throwingSendXhr() {
    return class ThrowingSendXhr extends FakeXhr {
      failing: 'before' | 'done' | undefined
      send(...args: unknown[]): void {
        if (this.failing === undefined) {
          super.send(...args)
          return
        }
        if (this.failing === 'done') this.readyState = XHR_DONE
        this.failing = undefined
        throw new DOMException('send failed')
      }
    }
  }

  it('keeps the open for the next send when the native send throws before a request (#496)', () => {
    const h = makeHarness()
    const Xhr = throwingSendXhr()
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    c.install()

    const xhr = new Xhr()
    xhr.open('POST', '/retry')
    xhr.failing = 'before'
    expect(() => xhr.send('body')).toThrow('send failed')
    xhr.send('body')
    xhr.finish(201)

    expect(c.snapshot().network.map((e) => [e.method, e.path, e.status])).toEqual([
      ['POST', '/retry', 201],
    ])
  })

  it('drops the open when the native send throws after the request ended (#496)', () => {
    const h = makeHarness()
    const Xhr = throwingSendXhr()
    const nativeOpen = Xhr.prototype.open
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    c.install()

    const xhr = new Xhr()
    xhr.open('GET', '/sync')
    xhr.failing = 'done'
    expect(() => xhr.send()).toThrow('send failed')
    nativeOpen.call(xhr, 'POST', '/unseen')
    xhr.send()
    xhr.finish(500)

    expect(c.snapshot().network).toEqual([])
  })

  it('keeps an open made inside a throwing native send, never the one it replaced (#496)', () => {
    const h = makeHarness()
    class ReopeningXhr extends FakeXhr {
      reopenWith: unknown
      /** Re-opens through the (patched) prototype, then throws before any request starts. */
      send(...args: unknown[]): void {
        if (this.reopenWith === undefined) {
          super.send(...args)
          return
        }
        const url = this.reopenWith
        this.reopenWith = undefined
        this.open('PUT', url)
        throw new DOMException('send failed')
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: ReopeningXhr } })
    c.install()

    const known = new ReopeningXhr()
    known.open('GET', '/before')
    known.reopenWith = '/inner'
    expect(() => known.send()).toThrow('send failed')
    known.send()
    known.finish(200)
    // A URL object whose href is no string: the inner open's URL is unknown, so nothing is.
    const unknown = new ReopeningXhr()
    unknown.open('GET', '/before')
    unknown.reopenWith = {}
    expect(() => unknown.send()).toThrow('send failed')
    unknown.send()
    unknown.finish(200)

    expect(c.snapshot().network.map((e) => [e.method, e.path, e.status])).toEqual([
      ['PUT', '/inner', 200],
    ])
  })

  it('keeps the open when another XHR is opened inside a throwing native send (#496 review)', () => {
    const h = makeHarness()
    class OpensOtherXhr extends FakeXhr {
      other: FakeXhr | undefined
      /** Opens another XHR through the (patched) prototype, then throws before any request. */
      send(...args: unknown[]): void {
        const { other } = this
        if (other === undefined) {
          super.send(...args)
          return
        }
        this.other = undefined
        other.open('GET', '/b')
        throw new DOMException('send failed')
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: OpensOtherXhr } })
    c.install()

    const a = new OpensOtherXhr()
    a.open('POST', '/a')
    a.other = new OpensOtherXhr()
    expect(() => a.send()).toThrow('send failed')
    a.send()
    a.finish(201)

    expect(c.snapshot().network.map((e) => [e.method, e.path, e.status])).toEqual([
      ['POST', '/a', 201],
    ])
  })

  it('rethrows the native send error when the ready state cannot be read (#496)', () => {
    const h = makeHarness()
    const Xhr = throwingSendXhr()
    const nativeOpen = Xhr.prototype.open
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    c.install()

    const xhr = new Xhr()
    xhr.open('GET', '/first')
    Object.defineProperty(xhr, 'readyState', {
      configurable: true,
      get(): number {
        throw new Error('readyState getter')
      },
    })
    xhr.failing = 'before'
    expect(() => xhr.send()).toThrow('send failed')
    // Unreadable, so the open is not kept: a send after an unseen open records nothing.
    Object.defineProperty(xhr, 'readyState', { configurable: true, writable: true, value: 0 })
    nativeOpen.call(xhr, 'POST', '/unseen')
    xhr.send()
    xhr.finish(200)

    expect(c.snapshot().network).toEqual([])
  })

  /**
   * A spec-modelled XHR: an open from any state but OPENED fires readystatechange; send fires
   * loadstart, or, when `sync`, ends inside it with readystatechange at DONE and loadend.
   */
  function eventfulXhr() {
    return class EventfulXhr extends FakeXhr {
      sync = false
      open(...args: unknown[]): void {
        const was = this.readyState
        super.open(...args)
        if (was !== XHR_OPENED) this.dispatchEvent(new Event('readystatechange'))
      }
      send(...args: unknown[]): void {
        super.send(...args)
        if (!this.sync) {
          this.dispatchEvent(new Event('loadstart'))
          return
        }
        this.readyState = XHR_DONE
        this.dispatchEvent(new Event('readystatechange'))
        this.dispatchEvent(new Event('loadend'))
      }
    }
  }

  it('records nothing for a send after a saved native send used the open (#500)', () => {
    const h = makeHarness()
    const Xhr = eventfulXhr()
    const { open: nativeOpen, send: nativeSend } = Xhr.prototype
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    c.install()

    // Asynchronous: the native send fires loadstart.
    const finished = new Xhr()
    finished.open('GET', '/async')
    nativeSend.call(finished)
    finished.finish(200)
    nativeOpen.call(finished, 'POST', '/unseen')
    finished.send()
    finished.finish(500)
    // Still in flight: a patched send throws, then a native open from OPENED fires nothing.
    const inFlight = new Xhr()
    inFlight.open('GET', '/in-flight')
    nativeSend.call(inFlight)
    expect(() => inFlight.send()).toThrow("The object's state must be OPENED.")
    nativeOpen.call(inFlight, 'POST', '/unseen')
    inFlight.send()
    inFlight.finish(500)
    // Synchronous: the native send ends inside it, at DONE.
    const sync = new Xhr()
    sync.open('GET', '/sync')
    sync.sync = true
    nativeSend.call(sync)
    sync.sync = false
    nativeOpen.call(sync, 'POST', '/unseen')
    sync.send()
    sync.finish(500)
    // A patched open after it is recorded as usual.
    sync.open('PUT', '/known')
    sync.send()
    sync.finish(201)

    expect(c.snapshot().network.map((e) => [e.method, e.path, e.status])).toEqual([
      ['PUT', '/known', 201],
    ])
  })

  it('drops the open when a throwing send started a request a listener re-opened (#500)', () => {
    const h = makeHarness()
    class ThrowingXhr extends eventfulXhr() {
      failing = false
      /** Starts the request (its listeners run), then throws, as a failed send override does. */
      send(...args: unknown[]): void {
        const failing = this.failing
        this.failing = false
        super.send(...args)
        this.sync = false
        if (failing) throw new DOMException('send failed')
      }
    }
    const nativeOpen = ThrowingXhr.prototype.open
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: ThrowingXhr } })
    c.install()

    // Re-opened through a saved native open from loadstart, while OPENED: no event of its own.
    const async = new ThrowingXhr()
    async.addEventListener('loadstart', () => nativeOpen.call(async, 'POST', '/unseen'), {
      once: true,
    })
    async.open('GET', '/first')
    async.failing = true
    expect(() => async.send()).toThrow('send failed')
    async.send()
    async.finish(500)
    // A failed synchronous request, re-opened from its DONE readystatechange.
    const sync = new ThrowingXhr()
    sync.addEventListener('readystatechange', () => {
      if (sync.readyState === XHR_DONE) nativeOpen.call(sync, 'POST', '/unseen')
    })
    sync.open('GET', '/first')
    sync.failing = true
    sync.sync = true
    expect(() => sync.send()).toThrow('send failed')
    sync.send()
    sync.finish(500)

    expect(c.snapshot().network).toEqual([])
  })

  it('never trusts an open from before release in a send through a kept patch (#500)', () => {
    const h = makeHarness()
    const c = capture(h)
    const release = c.install()
    const { send } = h.Xhr.prototype

    const xhr = new h.Xhr()
    xhr.open('GET', '/first')
    release()
    // Native again: this open is unseen, and the kept send must not take the first one's URL.
    xhr.open('POST', '/second')
    send.call(xhr)
    xhr.finish(500)

    expect(c.snapshot().network).toEqual([])
  })

  it('removes its open listeners once a send or a later open uses them (#500)', () => {
    const h = makeHarness()
    const Base = eventfulXhr()
    const active = new Map<string, Set<unknown>>()
    const listeners = (type: string): Set<unknown> => {
      const set = active.get(type) ?? new Set()
      active.set(type, set)
      return set
    }
    class CountingXhr extends Base {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        listeners(type).add(listener)
        super.addEventListener(type, listener)
      }
      removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        listeners(type).delete(listener)
        super.removeEventListener(type, listener)
      }
    }
    const nativeSend = CountingXhr.prototype.send
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: CountingXhr } })
    c.install()
    const watching = () => [listeners('loadstart').size, listeners('readystatechange').size]

    const xhr = new CountingXhr()
    xhr.open('GET', '/a')
    expect(watching()).toEqual([1, 1])
    xhr.open('GET', '/b')
    expect(watching()).toEqual([1, 1])
    xhr.send()
    expect(watching()).toEqual([0, 0])
    xhr.finish(200)
    xhr.open('GET', '/c')
    nativeSend.call(xhr)
    expect(watching()).toEqual([0, 0])
    xhr.finish(200)

    expect(c.snapshot().network.map((e) => [e.path, e.status])).toEqual([['/b', 200]])
  })

  /** An XHR class whose live loadstart / readystatechange watcher count is readable. */
  function watchedXhr(): { Xhr: typeof FakeXhr; watching: () => number[] } {
    const active = new Map<string, Set<unknown>>()
    const listeners = (type: string): Set<unknown> => {
      const set = active.get(type) ?? new Set()
      active.set(type, set)
      return set
    }
    class WatchedXhr extends eventfulXhr() {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        listeners(type).add(listener)
        super.addEventListener(type, listener)
      }
      removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        listeners(type).delete(listener)
        super.removeEventListener(type, listener)
      }
    }
    return {
      Xhr: WatchedXhr,
      watching: () => [listeners('loadstart').size, listeners('readystatechange').size],
    }
  }

  it('unwatches opens never sent on release (#505)', () => {
    const h = makeHarness()
    const { Xhr, watching } = watchedXhr()
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    const release = c.install()
    const first = new Xhr()
    const second = new Xhr()
    first.open('GET', '/a')
    second.open('GET', '/b')
    second.send()
    expect(watching()).toEqual([1, 1])

    release()

    expect(watching()).toEqual([0, 0])
  })

  it('still releases the other watchers when one removeEventListener throws (#505)', () => {
    const h = makeHarness()
    const { Xhr, watching } = watchedXhr()
    class Throwing extends Xhr {
      removeEventListener(): void {
        throw new Error('removeEventListener from the app')
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    const release = c.install()
    const bad = new Throwing()
    bad.open('GET', '/a')
    const good = new Xhr()
    good.open('GET', '/b')

    expect(() => release()).not.toThrow()
    expect(watching()).toEqual([1, 1])
  })

  it('unwatches an open whose listener the app fires from addEventListener (#505)', () => {
    const h = makeHarness()
    const { Xhr, watching } = watchedXhr()
    // What the dispatch would report: an error thrown by the capture's own listener.
    const errors: unknown[] = []
    class EagerXhr extends Xhr {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        super.addEventListener(type, listener)
        if (type !== 'loadstart' || typeof listener !== 'function') return
        try {
          listener.call(this, new Event(type))
        } catch (error) {
          errors.push(error)
        }
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    const release = c.install()

    new EagerXhr().open('GET', '/a')

    expect(errors).toEqual([])
    // Used up as it was watched: no listener is left for it, and release has none to remove.
    expect(watching()).toEqual([0, 0])
    expect(() => release()).not.toThrow()
    expect(watching()).toEqual([0, 0])
  })

  it('leaves no open used up from addEventListener for a later send (#521)', () => {
    const h = makeHarness()
    const { Xhr, watching } = watchedXhr()
    class EagerXhr extends Xhr {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        super.addEventListener(type, listener)
        if (type === 'loadstart' && typeof listener === 'function') {
          listener.call(this, new Event(type))
        }
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    c.install()

    const xhr = new EagerXhr()
    xhr.open('GET', '/used')
    xhr.send()
    xhr.finish(500)

    // The open was used before the send, so the send can't tell what it requests.
    expect(c.snapshot().network).toEqual([])
    expect(watching()).toEqual([0, 0])
  })

  it('keeps the newer open when the app re-opens from addEventListener (#521)', () => {
    const h = makeHarness()
    const { Xhr, watching } = watchedXhr()
    class ReopeningXhr extends Xhr {
      reopened = false
      addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        super.addEventListener(type, listener)
        if (type !== 'loadstart' || this.reopened) return
        this.reopened = true
        this.open('POST', '/newer')
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    c.install()

    const xhr = new ReopeningXhr()
    xhr.open('GET', '/older')
    // Only the newer open is watched: the older one's listeners went when it was replaced.
    expect(watching()).toEqual([1, 1])
    xhr.send()
    xhr.finish(200)

    expect(c.snapshot().network.map((e) => [e.method, e.path])).toEqual([['POST', '/newer']])
    expect(watching()).toEqual([0, 0])
  })

  it('adds no open listener after a release from addEventListener (#521)', () => {
    const h = makeHarness()
    const { Xhr, watching } = watchedXhr()
    let release = NOOP
    class ReleasingXhr extends Xhr {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        super.addEventListener(type, listener)
        if (type === 'loadstart') release()
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    release = c.install()

    new ReleasingXhr().open('GET', '/a')

    expect(watching()).toEqual([0, 0])
  })

  it('does not keep an unsent open alive through its release registry (#505)', () => {
    const h = makeHarness()
    const { Xhr } = watchedXhr()
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    const release = c.install()
    const real = (globalThis as { WeakRef?: unknown }).WeakRef
    const refs: object[] = []
    class SpyRef<T extends object> {
      constructor(readonly value: T) {
        refs.push(this)
      }
      deref(): T | undefined {
        return this.value
      }
    }
    vi.stubGlobal('WeakRef', SpyRef)
    try {
      new Xhr().open('GET', '/a')
    } finally {
      vi.stubGlobal('WeakRef', real)
    }
    // The registry holds the open through a WeakRef, never the XHR or its open directly.
    expect(refs).toHaveLength(1)
    release()
  })

  it('lets the engine collect an unsent open while capture is installed (#505)', async () => {
    setFlagsFromString('--expose-gc')
    const gc = runInNewContext('gc') as () => void
    const Ref = (globalThis as unknown as { WeakRef: new (target: object) => WeakTarget }).WeakRef
    const h = makeHarness()
    const release = capture(h).install()
    const kept = new h.Xhr()
    kept.open('GET', '/kept')
    const dropped = ((): WeakTarget => {
      const xhr = new h.Xhr()
      xhr.open('GET', '/dropped')
      return new Ref(xhr)
    })()
    // A WeakRef keeps its target alive until the current job ends.
    await new Promise((resolve) => setTimeout(resolve, 0))
    gc()

    // Nothing the capture holds (registry, open map, listeners) keeps the dropped XHR alive.
    expect(dropped.deref()).toBeUndefined()
    release()
    expect(kept.readyState).toBe(XHR_OPENED)
  })

  it('prunes registry entries whose open was collected (#505)', () => {
    const h = makeHarness()
    const { Xhr } = watchedXhr()
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    const release = c.install()
    const real = (globalThis as { WeakRef?: unknown }).WeakRef
    let releasing = false
    const dead = new Set<object>()
    let deadReadOnRelease = 0
    class DeadRef<T extends object> {
      constructor(readonly value: T) {}
      deref(): T | undefined {
        if (!dead.has(this)) return this.value
        if (releasing) deadReadOnRelease += 1
        return undefined
      }
    }
    const refs: DeadRef<object>[] = []
    class TrackedRef<T extends object> extends DeadRef<T> {
      constructor(value: T) {
        super(value)
        refs.push(this)
      }
    }
    vi.stubGlobal('WeakRef', TrackedRef)
    try {
      for (let i = 0; i < 100; i += 1) new Xhr().open('GET', `/${i}`)
      // Their XHRs are collected: the next opens past the threshold prune them.
      for (const ref of refs) dead.add(ref)
      for (let i = 0; i < 100; i += 1) new Xhr().open('GET', `/more${i}`)
      releasing = true
      release()
    } finally {
      vi.stubGlobal('WeakRef', real)
    }

    expect(refs).toHaveLength(200)
    // Release reads only the entries still in the registry: none of the collected ones.
    expect(deadReadOnRelease).toBe(0)
  })

  it('opens and records as before #505 on an engine without WeakRef', () => {
    const h = makeHarness()
    const { Xhr, watching } = watchedXhr()
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: Xhr } })
    const release = c.install()
    vi.stubGlobal('WeakRef', undefined)
    const unsent = new Xhr()
    const used = new Xhr()

    expect(() => unsent.open('GET', '/a')).not.toThrow()
    expect(unsent.readyState).toBe(XHR_OPENED)
    used.open('GET', '/b')
    used.send()
    expect(c.snapshot().network.map((e) => e.path)).toEqual(['/b'])
    expect(watching()).toEqual([1, 1])
    // Unregistered, as on main: release cannot reach the unsent open's watchers.
    expect(() => release()).not.toThrow()
    expect(watching()).toEqual([1, 1])
  })

  it('records as before when the open listeners cannot be added (#500)', () => {
    const h = makeHarness()
    class NoWatchXhr extends FakeXhr {
      addEventListener(type: string, listener: EventListenerOrEventListenerObject | null): void {
        if (type !== 'loadend') throw new Error('addEventListener from the app')
        super.addEventListener(type, listener)
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: NoWatchXhr } })
    c.install()

    const xhr = new NoWatchXhr()
    expect(() => xhr.open('GET', '/a')).not.toThrow()
    xhr.send()
    xhr.finish(404)

    expect(c.snapshot().network.map((e) => [e.path, e.status])).toEqual([['/a', 404]])
  })

  it('sends unrecorded, never throwing, when no listener can be added (#500)', () => {
    const h = makeHarness()
    class NoListenerXhr extends FakeXhr {
      addEventListener(): void {
        throw new Error('addEventListener from the app')
      }
    }
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: NoListenerXhr } })
    c.install()

    const xhr = new NoListenerXhr()
    xhr.open('GET', '/a')
    expect(() => xhr.send('body')).not.toThrow()
    xhr.finish(500)

    expect(xhr.calls).toEqual([
      ['open', 'GET', '/a'],
      ['send', 'body'],
    ])
    expect(c.snapshot().network).toEqual([])
  })

  it('detaches every request in flight on release, so none finishes after a reinstall (#486)', () => {
    const h = makeHarness()
    const c = capture(h)
    const release = c.install()

    const xhr = new h.Xhr()
    xhr.open('GET', '/before')
    xhr.send()
    release()

    c.install()
    xhr.open('GET', '/after')
    xhr.send()
    h.clock.t += 5
    xhr.finish(500, 'after failed', 'text')

    expect(c.snapshot().network.map((e) => [e.path, e.status, e.errorBody, e.durationMs])).toEqual([
      ['/before', null, undefined, 0],
      ['/after', 500, 'after failed', 5],
    ])
  })
})

describe('createFeedbackCapture — the patches pass requests through, never coercing app values', () => {
  /** A clock reading `values` in turn; a function value is called instead (to throw). */
  function sequenceClock(...values: readonly (number | (() => number))[]): () => number {
    let call = 0
    return () => {
      const value = values[Math.min(call, values.length - 1)]
      call += 1
      return typeof value === 'function' ? value() : value
    }
  }

  const THROWS = (): number => {
    throw new Error('clock broke')
  }

  it.each([
    ['throws', THROWS],
    ['returns NaN', () => Number.NaN],
  ])('sends fetch and XHR requests unrecorded when the clock %s', async (_label, now) => {
    const h = makeHarness()
    const ok = new Response('ok', { status: 200 })
    h.fetchMock.mockResolvedValue(ok)
    const c = createFeedbackCapture({ target: h.target, now })
    c.install()

    await expect(h.target.fetch!('/api/a', { method: 'POST' })).resolves.toBe(ok)
    const xhr = new h.Xhr()
    xhr.open('GET', '/api/b')
    xhr.send('body')
    xhr.finish(200)

    expect(h.fetchMock).toHaveBeenCalledWith('/api/a', { method: 'POST' })
    expect(xhr.calls).toEqual([
      ['open', 'GET', '/api/b'],
      ['send', 'body'],
    ])
    expect(c.snapshot().network).toEqual([])
  })

  it('keeps the status and records no duration when the clock fails at the end', async () => {
    const h = makeHarness()
    const START = Date.UTC(2026, 11, 6, 12)
    h.fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    const c = createFeedbackCapture({ target: h.target, now: sequenceClock(START, THROWS) })
    c.install()
    await h.target.fetch!('/api/a')

    const xhrHarness = makeHarness()
    const xhrCapture = createFeedbackCapture({
      target: xhrHarness.target,
      now: sequenceClock(START, Number.NaN),
    })
    xhrCapture.install()
    const xhr = new xhrHarness.Xhr()
    xhr.open('GET', '/api/b')
    xhr.send()
    xhr.finish(500, 'boom', 'text')

    expect(c.snapshot().network).toEqual([
      {
        method: 'GET',
        path: '/api/a',
        status: 204,
        durationMs: 0,
        startedAt: '2026-12-06T12:00:00.000Z',
      },
    ])
    expect(xhrCapture.snapshot().network).toEqual([
      {
        method: 'GET',
        path: '/api/b',
        status: 500,
        durationMs: 0,
        startedAt: '2026-12-06T12:00:00.000Z',
        errorBody: 'boom',
      },
    ])
  })

  it('passes any fetch input through as native fetch would and records what it can', async () => {
    const h = makeHarness()
    h.fetchMock.mockImplementation(async () => new Response(null, { status: 200 }))
    const c = capture(h)
    c.install()
    const location = { href: 'https://app.example.com/inbox?token=t' }
    const opaque = { toString: vi.fn(() => '/opaque') }

    for (const input of [null, 42, undefined, location, opaque]) {
      await expect(h.target.fetch!(input as unknown as string)).resolves.toBeInstanceOf(Response)
    }

    expect(h.fetchMock.mock.calls.map(([input]: unknown[]) => input)).toEqual([
      null,
      42,
      undefined,
      location,
      opaque,
    ])
    // Native fetch stringifies a non-Request input relative to the page, as recorded here. An
    // object that is neither a URL nor a Request is left out, so its toString is never run twice.
    expect(c.snapshot().network.map((e) => e.path)).toEqual([
      '/week/null',
      '/week/42',
      '/week/undefined',
      `/inbox?token=${REDACTED}`,
    ])
    expect(opaque.toString).not.toHaveBeenCalled()
  })

  it('never stringifies a function input or a non-string method; native fetch does, once', async () => {
    const h = makeHarness()
    h.fetchMock.mockImplementation(async (input: unknown, init?: { method?: unknown }) => {
      String(input)
      String(init?.method)
      return new Response(null, { status: 200 })
    })
    const c = capture(h)
    c.install()
    const fn = Object.assign(() => undefined, { toString: vi.fn(() => '/fn') })
    const method = { toString: vi.fn(() => 'POST') }

    await h.target.fetch!(fn as unknown as string)
    await h.target.fetch!('/a', { method: method as unknown as string })
    await h.target.fetch!('/b', { method: null as unknown as string })
    await h.target.fetch!('/c', { method: 'patch' })

    expect(fn.toString).toHaveBeenCalledTimes(1)
    expect(method.toString).toHaveBeenCalledTimes(1)
    // A non-string method is recorded as `?`; a function input is left out like any object.
    expect(c.snapshot().network.map((e) => [e.method, e.path])).toEqual([
      ['?', '/a'],
      ['?', '/b'],
      ['PATCH', '/c'],
    ])
  })

  it('hands the real fetch exactly the arguments it was called with', async () => {
    const h = makeHarness()
    h.fetchMock.mockResolvedValue(new Response(null, { status: 200 }))
    const c = capture(h)
    c.install()

    await (h.target.fetch as (...args: unknown[]) => Promise<Response>)('/one')
    await (h.target.fetch as (...args: unknown[]) => Promise<Response>)('/three', {}, 'extra')

    expect(h.fetchMock.mock.calls).toEqual([['/one'], ['/three', {}, 'extra']])
    expect(c.snapshot().network.map((e) => e.path)).toEqual(['/one', '/three'])
  })

  it('rejects with the exact reason, never stringifying it', async () => {
    const h = makeHarness()
    const nullProto: unknown = Object.create(null)
    const coercible = { toString: vi.fn(() => 'r'), valueOf: vi.fn(() => 1) }
    const fnReason = Object.assign(() => undefined, { toString: vi.fn(() => 'f') })
    const { proxy, revoke } = Proxy.revocable({}, {})
    revoke()
    const odd = new Error('kept out')
    Object.defineProperty(odd, 'message', { value: coercible })
    const abort = new DOMException('signal is aborted without reason', 'AbortError')
    const reasons: unknown[] = [nullProto, coercible, fnReason, proxy, odd, abort, 7, undefined]
    const c = capture(h)
    c.install()

    for (const reason of reasons) {
      h.fetchMock.mockRejectedValueOnce(reason)
      // Kept in a variable, not returned from the callback: resolving a promise with a revoked
      // Proxy reads its `then` and throws.
      let caught: unknown = 'resolved'
      await h.target.fetch!('/r').then(NOOP, (error: unknown) => {
        caught = error
      })
      expect(caught === reason).toBe(true)
    }

    expect(coercible.toString).not.toHaveBeenCalled()
    expect(coercible.valueOf).not.toHaveBeenCalled()
    expect(fnReason.toString).not.toHaveBeenCalled()
    expect(c.snapshot().network.map((e) => [e.status, e.errorBody])).toEqual([
      [null, '[object]'],
      [null, '[object]'],
      [null, '[function]'],
      [null, '[object]'],
      [null, '[object]'],
      [null, 'AbortError: signal is aborted without reason'],
      [null, '7'],
      [null, 'undefined'],
    ])
  })

  it('resolves with whatever the inner fetch resolved with, recording what it can read', async () => {
    const h = makeHarness()
    const used = new Response('body', { status: 500 })
    await used.text()
    const throwing = {
      get status(): number {
        throw new Error('no status')
      },
    }
    const results: unknown[] = [undefined, null, { status: '500' }, throwing, used]
    const c = capture(h)
    c.install()

    for (const result of results) {
      h.fetchMock.mockResolvedValueOnce(result)
      const resolved: unknown = await h.target.fetch!('/x')
      expect(resolved === result).toBe(true)
    }
    await new Promise((r) => setTimeout(r, 0))

    expect(c.snapshot().network.map((e) => [e.status, e.errorBody])).toEqual([
      [null, undefined],
      [null, undefined],
      [null, undefined],
      [null, undefined],
      [500, undefined],
    ])
  })

  it('passes a fetch through unrecorded when a screenshot stylesheet resolver throws (#481)', async () => {
    const h = makeHarness()
    const ok = new Response(null, { status: 200 })
    h.fetchMock.mockResolvedValue(ok)
    const c = capture(h)
    c.install()
    const close = openScreenshotWindow(() => {
      throw new Error('resolver broke')
    })

    try {
      await expect(h.target.fetch!('https://cdn.example.com/theme.css')).resolves.toBe(ok)
    } finally {
      close()
    }
    await h.target.fetch!('/after')

    expect(h.fetchMock.mock.calls).toEqual([['https://cdn.example.com/theme.css'], ['/after']])
    expect(c.snapshot().network.map((e) => e.path)).toEqual(['/after'])
  })

  it('calls native XHR open first, records only when it returned, and never stringifies', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()
    const method = { toString: vi.fn(() => 'GET') }
    const url = { toString: vi.fn(() => '/opaque') }

    const xhr = new h.Xhr()
    xhr.open('GET', '/kept')
    // A throwing open changes nothing natively, so the next send is still the /kept request.
    expect(() => xhr.open('BAD METHOD', '/thrown')).toThrow('is not a valid HTTP method')
    xhr.send()
    xhr.finish(200)

    // An open whose URL can't be read without its toString leaves the request unrecorded,
    // not recorded under the previous open's URL.
    const reopened = new h.Xhr()
    reopened.open('GET', '/stale')
    reopened.open('GET', url)
    reopened.send()
    reopened.finish(200)

    const odd = new h.Xhr()
    odd.open(method, '/odd')
    odd.send()
    odd.finish(204)

    const fresh = new h.Xhr()
    expect(() => fresh.open('BAD METHOD', '/never')).toThrow('is not a valid HTTP method')
    expect(() => fresh.send()).toThrow("The object's state must be OPENED.")

    expect(url.toString).toHaveBeenCalledTimes(1)
    expect(method.toString).toHaveBeenCalledTimes(1)
    expect(c.snapshot().network.map((e) => [e.method, e.path, e.status])).toEqual([
      ['GET', '/kept', 200],
      ['?', '/odd', 204],
    ])
  })

  it('hands native abort its exact this and arguments and result, never coercing them', () => {
    const h = makeHarness()
    const result = { from: 'native abort' }
    const nativeAbort = vi.fn(function (this: unknown): unknown {
      if (!(this instanceof FakeXhr)) throw new TypeError('Illegal invocation')
      return result
    })
    class SpyAbortXhr extends FakeXhr {}
    Object.defineProperty(SpyAbortXhr.prototype, 'abort', { value: nativeAbort, writable: true })
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: SpyAbortXhr } })
    c.install()
    const patched = SpyAbortXhr.prototype.abort as unknown as (...args: unknown[]) => unknown
    const coerce = { toString: vi.fn(() => 'x'), valueOf: vi.fn(() => 1) }
    const readyState = vi.fn(() => XHR_DONE)
    const stranger = {
      ...coerce,
      get readyState(): number {
        return readyState()
      },
    }

    expect(() => patched.call(null)).toThrow('Illegal invocation')
    expect(() => patched.call(undefined, coerce)).toThrow('Illegal invocation')
    expect(() => patched.call(stranger, coerce, 7)).toThrow('Illegal invocation')
    const xhr = new SpyAbortXhr()
    expect(patched.call(xhr, coerce, 'b')).toBe(result)

    // Compared by identity: a deep compare would read the stranger's readyState getter.
    const [nullThis, undefinedThis, strangerThis, xhrThis] = nativeAbort.mock.contexts
    expect([nullThis, undefinedThis]).toEqual([null, undefined])
    expect(strangerThis).toBe(stranger)
    expect(xhrThis).toBe(xhr)
    expect(nativeAbort.mock.contexts).toHaveLength(4)
    expect(nativeAbort.mock.calls).toEqual([[], [coerce], [coerce, 7], [coerce, 'b']])
    expect((nativeAbort.mock.calls as unknown[][])[3][0]).toBe(coerce)
    expect(readyState).not.toHaveBeenCalled()
    expect(coerce.toString).not.toHaveBeenCalled()
    expect(coerce.valueOf).not.toHaveBeenCalled()
  })

  it('leaves an XHR unrecorded, never throwing, when its URL href getter throws', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()
    const url = {
      get href(): string {
        throw new Error('href getter from the app')
      },
      toString: () => '/real',
    }

    const xhr = new h.Xhr()
    xhr.open('GET', '/stale')
    expect(() => xhr.open('GET', url)).not.toThrow()
    xhr.send()
    xhr.finish(200)

    expect(xhr.calls.map((call) => call[0])).toEqual(['open', 'open', 'send'])
    expect(c.snapshot().network).toEqual([])
  })

  it('reads a fetch init method getter once', async () => {
    const h = makeHarness()
    h.fetchMock.mockResolvedValue(new Response(null, { status: 200 }))
    const c = capture(h)
    c.install()
    const read = vi.fn(() => 'post')
    const init = {
      get method(): string {
        return read()
      },
    }

    await h.target.fetch!('/m', init as RequestInit)

    expect(read).toHaveBeenCalledTimes(1)
    expect(c.snapshot().network.map((e) => e.method)).toEqual(['POST'])
  })

  it('records one entry when send is called twice, as the native second send throws', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    const xhr = new h.Xhr()
    xhr.open('POST', '/once')
    xhr.send('a')
    expect(() => xhr.send('b')).toThrow("The object's state must be OPENED.")
    h.clock.t += 5
    xhr.finish(500, 'failed', 'text')

    expect(c.snapshot().network).toEqual([
      {
        method: 'POST',
        path: '/once',
        status: 500,
        durationMs: 5,
        startedAt: '2026-12-06T12:00:00.000Z',
        errorBody: 'failed',
      },
    ])
  })
})

describe('createFeedbackCapture — console', () => {
  it('records scrubbed, truncated error and warn lines and still calls the originals', () => {
    const h = makeHarness()
    const c = capture(h, { bodyLimit: 40 })
    c.install()

    h.target.console.error('auth failed', { token: 'ghp_' + 'a1B2'.repeat(9) })
    h.clock.t += 1000
    h.target.console.warn('slow', 'x'.repeat(40))

    expect(h.errorMock).toHaveBeenCalledWith('auth failed', { token: 'ghp_' + 'a1B2'.repeat(9) })
    expect(h.warnMock).toHaveBeenCalledWith('slow', 'x'.repeat(40))
    const [error, warn] = c.snapshot().console
    expect(error).toEqual({
      level: 'error',
      message: `auth failed {"token":"${REDACTED}"}`,
      at: '2026-12-06T12:00:00.000Z',
    })
    expect(warn?.level).toBe('warn')
    expect(warn?.message).toContain('[truncated')
    expect(warn?.at).toBe('2026-12-06T12:00:01.000Z')
  })

  it('redacts the whole line before cutting it, so a late secret never shows', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    // The credential sits inside a stringified-JSON field longer than 4× the body limit.
    const detail = JSON.stringify({ token: 'S3CRETVALUE', trace: 'x'.repeat(9000) })
    h.target.console.error('request failed', { error: 'bad', detail })

    const message = c.snapshot().console[0]?.message ?? ''
    expect(message).not.toContain('S3CRETVALUE')
    expect(
      message.startsWith(`request failed {"error":"bad","detail":"{\\"token\\":\\"${REDACTED}`),
    ).toBe(true)
  })

  it('redacts a long error body whole before cutting it', async () => {
    const h = makeHarness()
    const detail = JSON.stringify({ token: 'S3CRETVALUE', trace: 'x'.repeat(9000) })
    h.fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: 'bad', detail }), { status: 500 }),
    )
    const c = capture(h)
    c.install()

    await h.target.fetch!('/api/fail')

    await vi.waitFor(() => expect(c.snapshot().network[0]?.errorBody).toBeDefined())
    expect(c.snapshot().network[0]?.errorBody).not.toContain('S3CRETVALUE')
  })

  it('hides a secret a credential word names across console arguments (#631 review)', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()

    h.target.console.error('payload', ['token:', 'x S3CRET'])
    h.target.console.warn('payload', { a: 'token: pwd:', b: { c: 'S3CRET' } })
    h.target.console.error('token:', 'S3CRET')
    h.target.console.warn('[', { body: JSON.stringify(['token is', 'S3CRET']) })

    const messages = c.snapshot().console.map((entry) => entry.message)
    expect(messages).toHaveLength(4)
    for (const message of messages) expect(message).not.toContain('S3CRET')
  })

  it('clamps bodyLimit so a line plus its truncation marker fits the server field limit', () => {
    const h = makeHarness()
    const c = capture(h, { bodyLimit: 100_000 })
    c.install()

    h.target.console.warn('w '.repeat(20_000))

    const message = c.snapshot().console[0]?.message ?? ''
    expect(message.startsWith('w w ')).toBe(true)
    expect(message).toMatch(/… \[truncated \d+ chars\]$/)
    expect(message.length).toBeLessThan(8000)
  })

  it('never throws from the patched console and always calls the original', () => {
    const h = makeHarness()
    const c = createFeedbackCapture({ target: h.target, now: () => Number.NaN })
    c.install()
    const { proxy, revoke } = Proxy.revocable({}, {})
    revoke()

    expect(() => h.target.console.error('bad clock')).not.toThrow()
    expect(() => h.target.console.warn(proxy)).not.toThrow()

    expect(h.errorMock).toHaveBeenCalledWith('bad clock')
    // A revoked Proxy can't go through deep equality, so compare identity.
    expect(h.warnMock.mock.calls[0]?.[0] === proxy).toBe(true)
    expect(c.snapshot().console).toEqual([])
  })

  it('records a hostile console argument without throwing', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()
    const { proxy, revoke } = Proxy.revocable({}, {})
    revoke()

    h.target.console.error('failed:', proxy)

    expect(h.errorMock.mock.calls[0]?.[1] === proxy).toBe(true)
    expect(c.snapshot().console[0]?.message).toBe('failed: [unprintable object]')
  })

  it('keeps only the newest `limit` console lines', () => {
    const h = makeHarness()
    const c = capture(h, { limit: 2 })
    c.install()

    for (const n of [1, 2, 3]) h.target.console.warn(`w${n}`)

    expect(c.snapshot().console.map((e) => e.message)).toEqual(['w2', 'w3'])
  })
})

describe('createFeedbackCapture — install / uninstall', () => {
  it('patches once however often it is installed and restores originals on the last release', async () => {
    const h = makeHarness()
    const originalOpen = h.Xhr.prototype.open
    const originalSend = h.Xhr.prototype.send
    const originalAbort = h.Xhr.prototype.abort
    const c = capture(h)

    const releaseA = c.install()
    const patchedFetch = h.target.fetch
    const releaseB = c.install()
    expect(h.target.fetch).toBe(patchedFetch)
    expect(c.isInstalled()).toBe(true)

    releaseA()
    releaseA() // a release is one-shot
    expect(c.isInstalled()).toBe(true)
    expect(h.target.fetch).toBe(patchedFetch)

    releaseB()
    expect(c.isInstalled()).toBe(false)
    expect(h.target.fetch).toBe(h.fetchMock)
    expect(h.target.console.error).toBe(h.errorMock)
    expect(h.target.console.warn).toBe(h.warnMock)
    expect(h.Xhr.prototype.open).toBe(originalOpen)
    expect(h.Xhr.prototype.send).toBe(originalSend)
    expect(h.Xhr.prototype.abort).toBe(originalAbort)

    h.fetchMock.mockResolvedValue(new Response(null))
    await h.target.fetch!('/after')
    h.target.console.error('after')
    expect(c.snapshot().network).toEqual([])
    expect(c.snapshot().console).toEqual([])
  })

  const XHR_METHODS = ['open', 'send', 'abort'] as const

  it('leaves each XHR method’s own property as it was before install (#491)', () => {
    // Inherited: the harness class has no own open, send or abort.
    const h = makeHarness()
    const inherited = capture(h).install()
    expect(
      XHR_METHODS.every((name) => Object.prototype.hasOwnProperty.call(h.Xhr.prototype, name)),
    ).toBe(true)
    inherited()
    for (const name of XHR_METHODS) {
      expect(Object.getOwnPropertyDescriptor(h.Xhr.prototype, name), name).toBeUndefined()
      expect(h.Xhr.prototype[name], name).toBe(FakeXhr.prototype[name])
    }

    // Own: put back as they were, descriptor for descriptor.
    const h2 = makeHarness()
    class OwnXhr extends FakeXhr {}
    for (const name of XHR_METHODS) {
      Object.defineProperty(OwnXhr.prototype, name, {
        value: FakeXhr.prototype[name],
        writable: true,
        enumerable: true,
        configurable: true,
      })
    }
    const before = XHR_METHODS.map((name) =>
      Object.getOwnPropertyDescriptor(OwnXhr.prototype, name),
    )
    const own = capture({ ...h2, target: { ...h2.target, XMLHttpRequest: OwnXhr } }).install()
    own()
    expect(
      XHR_METHODS.map((name) => Object.getOwnPropertyDescriptor(OwnXhr.prototype, name)),
    ).toEqual(before)
  })

  it('restores an inherited accessor abort through its setter, adding no own property (#491)', () => {
    const h = makeHarness()
    const nativeAbort = FakeXhr.prototype.abort
    let current = nativeAbort
    const assigned: unknown[] = []
    class AccessorBaseXhr extends FakeXhr {}
    Object.defineProperty(AccessorBaseXhr.prototype, 'abort', {
      get: () => current,
      set(value: typeof nativeAbort) {
        assigned.push(value)
        current = value
      },
      configurable: true,
    })
    class InheritingXhr extends AccessorBaseXhr {}
    const release = capture({
      ...h,
      target: { ...h.target, XMLHttpRequest: InheritingXhr },
    }).install()
    release()

    expect(Object.getOwnPropertyDescriptor(InheritingXhr.prototype, 'abort')).toBeUndefined()
    expect(assigned).toHaveLength(2)
    expect(assigned[1]).toBe(nativeAbort)
    expect(current).toBe(nativeAbort)
  })

  it('assigns an inherited method back when its own copy cannot be deleted (#491 review)', () => {
    // Sealed after install: the copies the patch created can no longer be deleted.
    const h = makeHarness()
    const c = capture(h)
    const release = c.install()
    Object.seal(h.Xhr.prototype)
    expect(() => release()).not.toThrow()
    expect(c.isInstalled()).toBe(false)
    for (const name of XHR_METHODS)
      expect(h.Xhr.prototype[name], name).toBe(FakeXhr.prototype[name])

    // A Proxy whose deleteProperty trap reports failure.
    const h2 = makeHarness()
    const proto = new Proxy(h2.Xhr.prototype, { deleteProperty: () => false })
    const c2 = capture({ ...h2, target: { ...h2.target, XMLHttpRequest: { prototype: proto } } })
    const release2 = c2.install()
    expect(proto.open).not.toBe(FakeXhr.prototype.open)
    expect(() => release2()).not.toThrow()
    for (const name of XHR_METHODS) expect(proto[name], name).toBe(FakeXhr.prototype[name])
  })

  it('assigns back an inherited method whose delete trap reports a delete it did not make (#491)', () => {
    const h = makeHarness()
    const proto = new Proxy(h.Xhr.prototype, { deleteProperty: () => true })
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: { prototype: proto } } })
    const release = c.install()
    expect(proto.open).not.toBe(FakeXhr.prototype.open)
    release()
    for (const name of XHR_METHODS) expect(proto[name], name).toBe(FakeXhr.prototype[name])
  })

  it('assigns back an inherited method whose delete trap throws (#491)', () => {
    const h = makeHarness()
    const proto = new Proxy(h.Xhr.prototype, {
      deleteProperty(): never {
        throw new Error('deleteProperty trap from the app')
      },
    })
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: { prototype: proto } } })
    const release = c.install()
    expect(() => release()).not.toThrow()
    for (const name of XHR_METHODS) expect(proto[name], name).toBe(FakeXhr.prototype[name])
  })

  it('assigns back, as before, a method on a prototype whose own-property check throws (#491)', () => {
    const h = makeHarness()
    const proto = new Proxy(h.Xhr.prototype, {
      getOwnPropertyDescriptor(): never {
        throw new Error('getOwnPropertyDescriptor trap from the app')
      },
      set(object, key, value): boolean {
        return Reflect.set(object, key, value)
      },
    })
    const c = capture({ ...h, target: { ...h.target, XMLHttpRequest: { prototype: proto } } })

    const release = c.install()
    expect(proto.open).not.toBe(FakeXhr.prototype.open)
    expect(() => release()).not.toThrow()
    for (const name of XHR_METHODS) expect(proto[name], name).toBe(FakeXhr.prototype[name])
  })

  it('works on a target without fetch or XMLHttpRequest', () => {
    const h = makeHarness()
    const target: FeedbackCaptureTarget = { console: h.target.console }
    const c = createFeedbackCapture({ target, now: () => h.clock.t })

    const release = c.install()
    target.console.warn('only console')
    release()

    expect(c.snapshot()).toEqual({
      route: '/',
      viewport: { width: 0, height: 0, devicePixelRatio: 1 },
      userAgent: '',
      buildSha: null,
      network: [],
      console: [{ level: 'warn', message: 'only console', at: '2026-12-06T12:00:00.000Z' }],
    })
  })

  it('clear() empties both buffers', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()
    h.target.console.error('x')

    c.clear()

    expect(c.snapshot().console).toEqual([])
  })
})

describe('createFeedbackCapture — snapshot', () => {
  it('adds redacted route, viewport, user agent and build SHA', () => {
    const h = makeHarness()
    const c = capture(h)

    expect(c.snapshot('abc1234')).toEqual({
      route: `/week/2026-12-06?token=${REDACTED}&view=grid`,
      viewport: { width: 1280, height: 720, devicePixelRatio: 2 },
      userAgent: 'TestAgent/1.0',
      buildSha: 'abc1234',
      network: [],
      console: [],
    })
  })

  it('returns copies the buffers cannot mutate', () => {
    const h = makeHarness()
    const c = capture(h)
    c.install()
    h.target.console.warn('a')

    const snap = c.snapshot()
    h.target.console.warn('b')

    expect(snap.console).toHaveLength(1)
  })
})

describe('default target and shared capture', () => {
  it('uses the real window when no target is given', () => {
    const errorBefore = console.error
    const c = createFeedbackCapture()

    const release = c.install()
    expect(console.error).not.toBe(errorBefore)
    release()

    expect(console.error).toBe(errorBefore)
    expect(c.snapshot().userAgent).toBe(navigator.userAgent)
    expect(c.snapshot().route).toBe(new URL(window.location.href).pathname)
  })

  it('uses Date.now when no clock is given', () => {
    const h = makeHarness()
    const c = createFeedbackCapture({ target: h.target })
    c.install()

    h.target.console.warn('t')

    expect(Number.isNaN(Date.parse(c.snapshot().console[0]!.at))).toBe(false)
  })

  it('is a no-op on the server (no window)', () => {
    vi.stubGlobal('window', undefined)
    const errorBefore = console.error
    const c = createFeedbackCapture()

    const release = c.install()

    expect(console.error).toBe(errorBefore)
    expect(c.isInstalled()).toBe(false)
    release()
    expect(c.snapshot()).toMatchObject({ route: '/', userAgent: '', viewport: { width: 0 } })
    expect(installFeedbackCapture()).toBeTypeOf('function')
    expect(console.error).toBe(errorBefore)
  })

  it('installFeedbackCapture installs the shared capture, reference-counted', () => {
    const shared = getFeedbackCapture()
    expect(getFeedbackCapture()).toBe(shared)

    const releaseA = installFeedbackCapture()
    const releaseB = installFeedbackCapture()
    console.warn('captured by the shared buffer')
    releaseA()
    expect(shared.isInstalled()).toBe(true)
    releaseB()

    expect(shared.isInstalled()).toBe(false)
    expect(shared.snapshot().console.slice(-1)[0]?.message).toBe('captured by the shared buffer')
    shared.clear()
  })
})
