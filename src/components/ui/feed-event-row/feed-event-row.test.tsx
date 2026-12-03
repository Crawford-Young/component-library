import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/ui/button'
import { FeedEventRow } from './feed-event-row'

const T0 = new Date('2026-12-03T12:00:00Z')
const THREE_MIN_AGO = new Date(T0.getTime() - 3 * 60_000)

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

  it('shows the compact age visually and the spoken age as screen-reader text', () => {
    const { container } = render(<FeedEventRow name="ada_l" timestamp={THREE_MIN_AGO} />)
    const time = container.querySelector('time')!
    expect(time.querySelector('[aria-hidden="true"]')).toHaveTextContent(/^3m$/)
    expect(time.querySelector('.sr-only')).toHaveTextContent(/^3 minutes ago$/)
  })

  it('accepts an ISO string timestamp and normalises the dateTime', () => {
    const { container } = render(<FeedEventRow name="raid" timestamp="2026-12-03T07:00:00-05:00" />)
    expect(container.querySelector('time')).toHaveAttribute('datetime', '2026-12-03T12:00:00.000Z')
    expect(container.querySelector('time')).toHaveTextContent('now')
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

  it('server-renders the dateTime with a stable empty age (SSR-safe)', () => {
    const spy = vi.spyOn(Date, 'now')
    const markup = renderToString(<FeedEventRow name="ada_l" timestamp={THREE_MIN_AGO} />)
    expect(markup).toContain(`dateTime="${THREE_MIN_AGO.toISOString()}"`)
    expect(markup).not.toContain('3m')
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

  it('asChild makes a button the hit area, named by name, detail and spoken age', async () => {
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
    const main = screen.getByRole('button', { name: 'ada_l followed 3 minutes ago' })
    expect(main).toHaveAttribute('data-slot', 'list-row-main')
    await user.click(main)
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Shout out' })).toBeInTheDocument()
  })

  it('has displayName FeedEventRow', () => {
    expect(FeedEventRow.displayName).toBe('FeedEventRow')
  })
})
