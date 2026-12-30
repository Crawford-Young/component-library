import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as barrel from '.'
import { LiveFeed, isScrolledToEnd } from './live-feed'

/*
 * happy-dom reports every scroll metric as 0 and never scrolls, so the log's metrics are
 * driven by hand: `scrollHeight` / `clientHeight` from `metrics`, a writable `scrollTop`,
 * and a `scrollTo` that records the call and moves `scrollTop` (clamped) like a browser.
 */
const metrics = { scrollHeight: 0, clientHeight: 0, scrollTop: 0 }
let scrollToCalls: ScrollToOptions[] = []
let reducedMotion = false
let resizeCallback: ResizeObserverCallback | undefined
const observed: Element[] = []
const disconnect = vi.fn()

function isLog(el: Element): boolean {
  return el.getAttribute('role') === 'log'
}

beforeEach(() => {
  metrics.scrollHeight = 0
  metrics.clientHeight = 0
  metrics.scrollTop = 0
  scrollToCalls = []
  reducedMotion = false
  resizeCallback = undefined
  observed.length = 0
  disconnect.mockClear()
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return isLog(this) ? metrics.scrollHeight : 0
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return isLog(this) ? metrics.clientHeight : 0
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollTop', {
    configurable: true,
    get(this: HTMLElement) {
      return isLog(this) ? metrics.scrollTop : 0
    },
    set(this: HTMLElement, value: number) {
      if (isLog(this)) metrics.scrollTop = value
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    value(this: HTMLElement, options: ScrollToOptions) {
      if (!isLog(this)) return
      scrollToCalls.push(options)
      const max = Math.max(0, metrics.scrollHeight - metrics.clientHeight)
      metrics.scrollTop = Math.min(options.top ?? 0, max)
      // A browser reports the move with a scroll event.
      this.dispatchEvent(new Event('scroll'))
    },
  })
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' && reducedMotion,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb
      }
      observe(el: Element): void {
        observed.push(el)
      }
      disconnect = disconnect
    },
  )
})

afterEach(() => {
  for (const key of ['scrollHeight', 'clientHeight', 'scrollTop', 'scrollTo']) {
    Reflect.deleteProperty(HTMLElement.prototype, key)
  }
  vi.unstubAllGlobals()
})

function Feed({
  count,
  ...props
}: { readonly count: number } & Omit<React.ComponentProps<typeof LiveFeed>, 'children'>) {
  return (
    <LiveFeed className="h-64" {...props}>
      <ol>
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>message {i}</li>
        ))}
      </ol>
    </LiveFeed>
  )
}

/** A scrollable log: 1000px of content in a 200px viewport, sitting at the end. */
function scrollable(): void {
  metrics.scrollHeight = 1000
  metrics.clientHeight = 200
}

function userScrollTo(top: number): void {
  metrics.scrollTop = top
  fireEvent.scroll(screen.getByRole('log'))
}

const backToLive = () => screen.queryByRole('button', { name: /back to live/i })

const lastScrollTo = (): ScrollToOptions | undefined => scrollToCalls[scrollToCalls.length - 1]

describe('isScrolledToEnd', () => {
  it('is true when the container is not scrollable at all', () => {
    expect(isScrolledToEnd({ scrollHeight: 0, clientHeight: 0, scrollTop: 0 }, 24)).toBe(true)
    expect(isScrolledToEnd({ scrollHeight: 150, clientHeight: 200, scrollTop: 0 }, 0)).toBe(true)
  })

  it('is true at the end and within the threshold of it', () => {
    expect(isScrolledToEnd({ scrollHeight: 1000, clientHeight: 200, scrollTop: 800 }, 0)).toBe(true)
    expect(isScrolledToEnd({ scrollHeight: 1000, clientHeight: 200, scrollTop: 776 }, 24)).toBe(
      true,
    )
  })

  it('is false further up than the threshold', () => {
    expect(isScrolledToEnd({ scrollHeight: 1000, clientHeight: 200, scrollTop: 775 }, 24)).toBe(
      false,
    )
    expect(isScrolledToEnd({ scrollHeight: 1000, clientHeight: 200, scrollTop: 0 }, 24)).toBe(false)
  })
})

describe('LiveFeed', () => {
  it('renders its children inside a polite, focusable log named "Live feed" by default', () => {
    render(<Feed count={2} />)
    const log = screen.getByRole('log', { name: 'Live feed' })
    expect(log).toHaveAttribute('aria-live', 'polite')
    // Only new items are announced: changed text inside an item (a ticking age) is not.
    expect(log).toHaveAttribute('aria-relevant', 'additions')
    expect(log).toHaveAttribute('tabindex', '0')
    expect(log).toHaveTextContent('message 1')
  })

  it('names the log from aria-label or aria-labelledby', () => {
    const { unmount } = render(<Feed count={1} aria-label="Chat" />)
    expect(screen.getByRole('log', { name: 'Chat' })).toBeInTheDocument()
    unmount()
    render(
      <>
        <h2 id="events-heading">Events</h2>
        <Feed count={1} aria-labelledby="events-heading" />
      </>,
    )
    const log = screen.getByRole('log', { name: 'Events' })
    expect(log).not.toHaveAttribute('aria-label')
  })

  it('forwards ref, className and extra props to the root frame', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(<Feed count={1} ref={ref} data-testid="feed" />)
    const root = screen.getByTestId('feed')
    expect(ref.current).toBe(root)
    expect(root).toHaveClass('h-64')
    expect(root).toHaveAttribute('data-slot', 'live-feed')
  })

  it('makes both the frame and the scrolling log positioned, so sr-only text cannot escape', () => {
    render(<Feed count={1} data-testid="feed" viewportProps={{ className: 'p-2' }} />)
    expect(screen.getByTestId('feed').className.split(/\s+/)).toContain('relative')
    const logTokens = screen.getByRole('log').className.split(/\s+/)
    expect(logTokens).toEqual(expect.arrayContaining(['relative', 'overflow-y-auto', 'p-2']))
  })

  describe('viewportProps', () => {
    it('spreads onto the log, merging className', () => {
      render(<Feed count={1} viewportProps={{ className: 'p-2', id: 'chat-log', title: 'Chat' }} />)
      const log = screen.getByRole('log')
      expect(log).toHaveAttribute('id', 'chat-log')
      expect(log).toHaveAttribute('title', 'Chat')
      expect(log.className.split(/\s+/)).toEqual(
        expect.arrayContaining(['p-2', 'relative', 'overflow-y-auto']),
      )
    })

    it("composes the consumer's onScroll with the follow tracking", () => {
      scrollable()
      const onScroll = vi.fn()
      render(<Feed count={20} viewportProps={{ onScroll }} />)
      userScrollTo(300)
      expect(onScroll).toHaveBeenCalled()
      expect(backToLive()).toBeInTheDocument()
    })

    it("passes the consumer's onKeyDown through", () => {
      const onKeyDown = vi.fn()
      render(<Feed count={1} viewportProps={{ onKeyDown }} />)
      fireEvent.keyDown(screen.getByRole('log'), { key: 'End' })
      expect(onKeyDown).toHaveBeenCalledOnce()
    })

    it('lets the consumer override aria-* but never the log role', () => {
      render(
        <Feed
          count={1}
          aria-label="Chat"
          viewportProps={{ role: 'region', 'aria-live': 'off', 'aria-label': 'Stream chat' }}
        />,
      )
      const log = screen.getByRole('log', { name: 'Stream chat' })
      expect(log).toHaveAttribute('aria-live', 'off')
    })
  })

  it('exports only the component and its types from the barrel', () => {
    expect(Object.keys(barrel).sort()).toEqual(['LiveFeed'])
  })

  it('jumps instantly to the end on mount', () => {
    scrollable()
    render(<Feed count={20} />)
    expect(scrollToCalls).toEqual([{ top: 1000, behavior: 'instant' }])
    expect(metrics.scrollTop).toBe(800)
  })

  it('follows new items with an instant jump while at the end', () => {
    scrollable()
    const { rerender } = render(<Feed count={20} />)
    metrics.scrollHeight = 1040
    rerender(<Feed count={21} />)
    // Never smooth: Chrome drops a wheel scroll-up that lands while a smooth follow is still
    // animating, so a busy feed would ignore the viewer (#191 live check, 3 of 12 runs).
    expect(lastScrollTo()).toEqual({ top: 1040, behavior: 'instant' })
    expect(metrics.scrollTop).toBe(840)
    expect(backToLive()).not.toBeInTheDocument()
  })

  it('stops following and shows "Back to live" when the viewer scrolls up', () => {
    scrollable()
    const onFollowChange = vi.fn()
    const { rerender } = render(<Feed count={20} onFollowChange={onFollowChange} data-testid="f" />)
    userScrollTo(300)
    expect(onFollowChange).toHaveBeenCalledWith(false)
    expect(screen.getByTestId('f')).toHaveAttribute('data-following', 'false')
    expect(backToLive()).toBeInTheDocument()

    const calls = scrollToCalls.length
    metrics.scrollHeight = 1040
    rerender(<Feed count={21} onFollowChange={onFollowChange} data-testid="f" />)
    expect(scrollToCalls).toHaveLength(calls)
    expect(metrics.scrollTop).toBe(300)
  })

  it('keeps following through a downward scroll that has not reached the end yet', () => {
    scrollable()
    const onFollowChange = vi.fn()
    render(<Feed count={20} onFollowChange={onFollowChange} />)
    // A smooth Back-to-live scroll passes through positions short of the end on its way down.
    metrics.scrollHeight = 1040
    userScrollTo(810)
    expect(onFollowChange).not.toHaveBeenCalled()
    expect(backToLive()).not.toBeInTheDocument()
  })

  // Firefox animates a wheel scroll, so its first events are only a few px above the end.
  it('stops following on the first upward step, even within the threshold', () => {
    scrollable()
    const onFollowChange = vi.fn()
    const { rerender } = render(<Feed count={20} onFollowChange={onFollowChange} />)
    userScrollTo(797)
    expect(onFollowChange).toHaveBeenLastCalledWith(false)
    // The rest of the same gesture, still within the threshold, does not resume.
    userScrollTo(790)
    expect(onFollowChange).toHaveBeenCalledOnce()
    metrics.scrollHeight = 1040
    rerender(<Feed count={21} onFollowChange={onFollowChange} />)
    expect(metrics.scrollTop).toBe(790)
  })

  it('resumes on a downward scroll that arrives within the threshold, not on a sideways one', () => {
    scrollable()
    render(<Feed count={20} threshold={40} />)
    userScrollTo(700)
    userScrollTo(770)
    expect(backToLive()).not.toBeInTheDocument()
    userScrollTo(765)
    userScrollTo(765) // a horizontal scroll: no vertical movement
    expect(backToLive()).toBeInTheDocument()
  })

  it('keeps following when shrinking content pulls the log up with it at the end', () => {
    scrollable()
    render(<Feed count={20} />)
    metrics.scrollHeight = 960 // the browser clamps scrollTop to the new end
    userScrollTo(760)
    expect(backToLive()).not.toBeInTheDocument()
  })

  it('does not read its own jump to a shorter end as the viewer scrolling up', () => {
    scrollable()
    const { rerender } = render(<Feed count={20} />)
    // A browser reports the jump later, by when the content may have grown again.
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: () => {
        metrics.scrollTop = 760
      },
    })
    metrics.scrollHeight = 960 // old items trimmed
    rerender(<Feed count={19} />)
    metrics.scrollHeight = 1000 // e.g. an image loaded
    fireEvent.scroll(screen.getByRole('log'))
    expect(backToLive()).not.toBeInTheDocument()
  })

  it('resumes following when the viewer scrolls back down to the end', () => {
    scrollable()
    const onFollowChange = vi.fn()
    render(<Feed count={20} onFollowChange={onFollowChange} data-testid="f" />)
    userScrollTo(300)
    userScrollTo(500)
    expect(backToLive()).toBeInTheDocument()
    userScrollTo(800)
    expect(onFollowChange).toHaveBeenLastCalledWith(true)
    expect(onFollowChange).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('f')).toHaveAttribute('data-following', 'true')
    expect(backToLive()).not.toBeInTheDocument()
  })

  it('never stops following in a log that cannot scroll', () => {
    render(<Feed count={2} />)
    userScrollTo(0)
    expect(backToLive()).not.toBeInTheDocument()
  })

  it('"Back to live" scrolls to the end, resumes following and moves focus to the log', async () => {
    const user = userEvent.setup()
    scrollable()
    const onFollowChange = vi.fn()
    const { rerender } = render(<Feed count={20} onFollowChange={onFollowChange} />)
    userScrollTo(300)
    await user.click(backToLive()!)
    expect(lastScrollTo()).toEqual({ top: 1000, behavior: 'smooth' })
    expect(onFollowChange).toHaveBeenLastCalledWith(true)
    expect(backToLive()).not.toBeInTheDocument()
    expect(screen.getByRole('log')).toHaveFocus()

    metrics.scrollHeight = 1040
    rerender(<Feed count={21} onFollowChange={onFollowChange} />)
    expect(lastScrollTo()).toEqual({ top: 1040, behavior: 'instant' })
  })

  it('"Back to live" jumps instantly under prefers-reduced-motion', async () => {
    const user = userEvent.setup()
    reducedMotion = true
    scrollable()
    render(<Feed count={20} />)
    userScrollTo(300)
    await user.click(backToLive()!)
    expect(lastScrollTo()).toEqual({ top: 1000, behavior: 'instant' })
  })

  it('renders the pill outside the log, so its appearance is never announced as a log entry', () => {
    scrollable()
    render(<Feed count={20} />)
    userScrollTo(300)
    expect(screen.getByRole('log')).not.toContainElement(backToLive())
  })

  it('takes a custom pill label and a touch size reaching a 96px target', () => {
    scrollable()
    render(<Feed count={20} size="touch" backToLiveLabel="Jump to newest" />)
    userScrollTo(300)
    const pill = screen.getByRole('button', { name: 'Jump to newest' })
    expect(pill.className.split(/\s+/)).toEqual(expect.arrayContaining(['h-24', 'rounded-full']))
  })

  it('uses the compact pill by default', () => {
    scrollable()
    render(<Feed count={20} />)
    userScrollTo(300)
    expect(backToLive()!.className.split(/\s+/)).toContain('h-8')
  })

  it('stays at the end when the log or its content resizes while following', () => {
    scrollable()
    render(<Feed count={20} />)
    expect(observed).toHaveLength(2)
    expect(observed[0]).toBe(screen.getByRole('log'))
    metrics.scrollHeight = 1100 // e.g. an emote image finished loading
    act(() => resizeCallback!([], {} as ResizeObserver))
    expect(lastScrollTo()).toEqual({ top: 1100, behavior: 'instant' })
  })

  it('leaves the scroll position alone on resize while the viewer is reading history', () => {
    scrollable()
    render(<Feed count={20} />)
    userScrollTo(300)
    const calls = scrollToCalls.length
    act(() => resizeCallback!([], {} as ResizeObserver))
    expect(scrollToCalls).toHaveLength(calls)
  })

  it('disconnects its resize observer on unmount', () => {
    const { unmount } = render(<Feed count={1} />)
    unmount()
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('still renders and follows where ResizeObserver is missing (e.g. jsdom)', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    scrollable()
    const { rerender } = render(<Feed count={20} />)
    metrics.scrollHeight = 1040
    rerender(<Feed count={21} />)
    expect(lastScrollTo()).toEqual({ top: 1040, behavior: 'instant' })
  })

  it('anchors scrolling only while reading history, never while following', () => {
    scrollable()
    render(<Feed count={20} />)
    expect(screen.getByRole('log').className).toContain('[overflow-anchor:none]')
    userScrollTo(300)
    expect(screen.getByRole('log').className).not.toContain('[overflow-anchor:none]')
  })

  it('server-renders without touching window', () => {
    vi.stubGlobal('window', undefined)
    let markup = ''
    expect(() => {
      markup = renderToString(<Feed count={2} />)
    }).not.toThrow()
    expect(markup).toContain('role="log"')
  })

  it('has displayName LiveFeed', () => {
    expect(LiveFeed.displayName).toBe('LiveFeed')
  })
})
