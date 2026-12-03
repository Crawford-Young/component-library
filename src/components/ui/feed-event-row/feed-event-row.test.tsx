import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/ui/button'
import { LiveFeed } from '@/components/ui/live-feed'
import { FeedEventRow } from './feed-event-row'

// Local wall-clock fixtures, so the spoken "at 2:02 PM" holds in any test-runner timezone.
const T0 = new Date(2026, 11, 3, 14, 5)
const THREE_MIN_AGO = new Date(2026, 11, 3, 14, 2)
const SPOKEN_THREE_MIN_AGO = /^at 2:02\sPM$/

beforeEach(() => {
  vi.useRealTimers()
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(T0)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('FeedEventRow', () => {
  it('renders the kind icon, name, detail and relative age', () => {
    const { container } = render(
      <FeedEventRow
        icon={<svg data-testid="kind" aria-hidden="true" />}
        name="ada_l"
        detail="subscribed (Tier 1)"
        timestamp={THREE_MIN_AGO}
      />,
    )
    expect(screen.getByTestId('kind')).toBeInTheDocument()
    expect(screen.getByText('ada_l')).toBeInTheDocument()
    expect(screen.getByText('subscribed (Tier 1)')).toBeInTheDocument()
    const time = container.querySelector('time')!
    expect(time).toHaveAttribute('datetime', THREE_MIN_AGO.toISOString())
    expect(time).toHaveTextContent('3m')
  })

  it('hides the ticking compact age from AT and speaks the fixed local time instead', () => {
    const { container } = render(<FeedEventRow name="ada_l" timestamp={THREE_MIN_AGO} />)
    const time = container.querySelector('time')!
    expect(time.querySelector('[aria-hidden="true"]')).toHaveTextContent(/^3m$/)
    expect(time.querySelector('.sr-only')).toHaveTextContent(SPOKEN_THREE_MIN_AGO)
  })

  it('keeps the spoken time fixed while the visible age ticks', () => {
    const { container } = render(<FeedEventRow name="ada_l" timestamp={THREE_MIN_AGO} />)
    act(() => {
      vi.advanceTimersByTime(10 * 60_000)
    })
    const time = container.querySelector('time')!
    expect(time.querySelector('[aria-hidden="true"]')).toHaveTextContent(/^13m$/)
    expect(time.querySelector('.sr-only')).toHaveTextContent(SPOKEN_THREE_MIN_AGO)
  })

  it('accepts an ISO string timestamp and normalises the dateTime', () => {
    const { container } = render(<FeedEventRow name="raid" timestamp="2026-12-03T07:00:00-05:00" />)
    expect(container.querySelector('time')).toHaveAttribute('datetime', '2026-12-03T12:00:00.000Z')
  })

  it('renders no age for an unparseable timestamp instead of throwing', () => {
    const { container } = render(<FeedEventRow name="raid" timestamp="not a date" />)
    expect(screen.getByText('raid')).toBeInTheDocument()
    expect(container.querySelector('time')).not.toBeInTheDocument()
  })

  it('omits the detail when not given', () => {
    const { container } = render(<FeedEventRow name="ada_l" timestamp={T0} />)
    expect(container.querySelector('[data-slot="feed-event-row-detail"]')).not.toBeInTheDocument()
  })

  it('refreshes the age on an interval', () => {
    const { container } = render(<FeedEventRow name="ada_l" timestamp={T0} />)
    expect(container.querySelector('time')).toHaveTextContent('now')
    act(() => {
      vi.advanceTimersByTime(2 * 60_000)
    })
    expect(container.querySelector('time')).toHaveTextContent('2m')
  })

  it('server-renders the dateTime with no age and no local time (SSR-safe)', () => {
    const spy = vi.spyOn(Date, 'now')
    const markup = renderToString(<FeedEventRow name="ada_l" timestamp={THREE_MIN_AGO} />)
    expect(markup).toContain(`dateTime="${THREE_MIN_AGO.toISOString()}"`)
    expect(markup).not.toContain('3m')
    expect(markup).not.toContain(' PM')
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('positions the row so its sr-only age can never escape into a scroller', () => {
    const { container } = render(<FeedEventRow name="ada_l" timestamp={T0} />)
    expect(container.firstElementChild!.className.split(/\s+/)).toContain('relative')
  })

  it('forwards ref, className and extra props to the root row', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <FeedEventRow ref={ref} className="custom" data-testid="row" name="ada_l" timestamp={T0} />,
    )
    const row = screen.getByTestId('row')
    expect(ref.current).toBe(row)
    expect(row).toHaveClass('custom')
    expect(row).toHaveAttribute('data-slot', 'list-row')
  })

  it('size="touch" reaches a 96px target', () => {
    const { container } = render(<FeedEventRow size="touch" name="ada_l" timestamp={T0} />)
    const main = container.querySelector('[data-slot="list-row-main"]')!
    expect(main.className.split(/\s+/)).toContain('min-h-24')
  })

  it('asChild makes a button the hit area, named by name, detail and spoken time', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onClick = vi.fn()
    render(
      <FeedEventRow
        asChild
        name="ada_l"
        detail="followed"
        timestamp={THREE_MIN_AGO}
        action={<Button size="xs">Shout out</Button>}
      >
        <button type="button" onClick={onClick} />
      </FeedEventRow>,
    )
    const main = screen.getByRole('button', { name: /^ada_l followed at 2:02\sPM$/ })
    expect(main).toHaveAttribute('data-slot', 'list-row-main')
    await user.click(main)
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Shout out' })).toBeInTheDocument()
  })

  it('has displayName FeedEventRow', () => {
    expect(FeedEventRow.displayName).toBe('FeedEventRow')
  })
})

/** Text a screen reader can reach: everything outside `aria-hidden` subtrees. */
function exposedText(root: Element): string {
  const clone = root.cloneNode(true) as Element
  clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
  return clone.textContent ?? ''
}

function exposedMutations(records: readonly MutationRecord[]): readonly MutationRecord[] {
  return records.filter((r) => {
    const el = r.target instanceof Element ? r.target : r.target.parentElement
    return !el?.closest('[aria-hidden="true"]')
  })
}

describe('FeedEventRow in a LiveFeed (announcements)', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: () => undefined,
    })
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
  })

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
    vi.unstubAllGlobals()
  })

  function Events({ count }: { readonly count: number }) {
    return (
      <LiveFeed aria-label="Events">
        <ul>
          {Array.from({ length: count }, (_, i) => (
            <li key={i}>
              <FeedEventRow
                name={`viewer_${i}`}
                detail="followed"
                timestamp={new Date(THREE_MIN_AGO.getTime() + i * 1000)}
              />
            </li>
          ))}
        </ul>
      </LiveFeed>
    )
  }

  it('never changes text a screen reader can reach as the ages tick', () => {
    render(<Events count={3} />)
    const log = screen.getByRole('log', { name: 'Events' })
    const before = exposedText(log)
    const observer = new MutationObserver(() => undefined)
    observer.observe(log, { subtree: true, childList: true, characterData: true })
    act(() => {
      vi.advanceTimersByTime(2 * 60_000)
    })
    // The visible (aria-hidden) ages did tick...
    expect(log.querySelector('time [aria-hidden="true"]')).toHaveTextContent(/^5m$/)
    // ...but nothing exposed to AT changed, so the log has nothing to re-announce.
    expect(exposedMutations(observer.takeRecords())).toEqual([])
    expect(exposedText(log)).toBe(before)
    observer.disconnect()
  })

  it('makes a new event the only addition the log sees', () => {
    const { rerender } = render(<Events count={3} />)
    const log = screen.getByRole('log', { name: 'Events' })
    const observer = new MutationObserver(() => undefined)
    observer.observe(log, { subtree: true, childList: true, characterData: true })
    rerender(<Events count={4} />)
    const records = exposedMutations(observer.takeRecords())
    observer.disconnect()
    const added = records.flatMap((r) => Array.from(r.addedNodes))
    expect(added).toHaveLength(1)
    expect(added[0]).toHaveTextContent(/^viewer_3 followed/)
    expect(records.filter((r) => r.type === 'characterData' || r.removedNodes.length > 0)).toEqual(
      [],
    )
  })
})
