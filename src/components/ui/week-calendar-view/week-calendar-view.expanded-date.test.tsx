import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarDayCount } from './week-calendar-view'

/*
 * #339: `expandedDate` widens one day column to about twice the others at dayCount 7 and 3; every
 * column-aligned layer (headers, all-day row, hour grid) shares the one template.
 */

// Wednesday 2026-05-06; its week runs Sun 3 .. Sat 9.
const WED = '2026-05-06'
const THU = '2026-05-07'
const ONE = 'minmax(40px, 1fr)'
const TWO = 'minmax(40px, 2fr)'

const ALL_DAY: CalendarEvent = {
  id: 'a',
  title: 'Offsite',
  start: '2026-05-06T00:00:00',
  end: '2026-05-06T23:59:00',
  allDay: true,
}

const zeroRect = {
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
  width: 0,
  height: 0,
  x: 0,
  y: 0,
  toJSON: () => ({}),
} as DOMRect

function rect(left: number, right: number): DOMRect {
  return { ...zeroRect, left, right, x: left, width: right - left, bottom: 1000, height: 1000 }
}

/** The header row, all-day row and hour grid templates, in that order. */
function templates(): string[] {
  const header = screen.getByRole('button', { name: /^Wed 6$/ }).parentElement!
  const allDay = screen.getByText('All day').parentElement!
  const grid = document.querySelector('[data-drag-cell]')!.parentElement!.parentElement!
  return [header, allDay, grid].map((el) => el.style.gridTemplateColumns)
}

function weekTemplate(expandedIdx: number, count: number): string {
  const cols = Array.from({ length: count }, (_, i) => (i === expandedIdx ? TWO : ONE))
  return ['3rem', ...cols].join(' ')
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('expandedDate', () => {
  it('without it every column is an equal minmax(0, 1fr) track', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} />)
    expect(templates()).toEqual(Array(3).fill('3rem ' + Array(7).fill('minmax(0, 1fr)').join(' ')))
  })

  it('at dayCount 7 widens the matching column 2x, floored at 40px, in all three rows', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate={WED} />)
    expect(templates()).toEqual(Array(3).fill(weekTemplate(3, 7)))
  })

  it('at dayCount 3 widens the matching column', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        dayCount={3}
        events={[ALL_DAY]}
        expandedDate={THU}
      />,
    )
    expect(templates()).toEqual(Array(3).fill(weekTemplate(1, 3)))
  })

  it('a date outside the range renders byte-identical output', () => {
    const plain = render(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} />)
    const html = plain.container.innerHTML
    plain.unmount()
    const { container } = render(
      <WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate="2026-05-10" />,
    )
    expect(container.innerHTML).toBe(html)
  })

  it('a malformed date has no effect', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate="May 6" />)
    expect(templates()[0]).toBe('3rem ' + Array(7).fill('minmax(0, 1fr)').join(' '))
  })

  it.each<WeekCalendarDayCount>([1, 2, 4, 5, 6])('is a no-op at dayCount %i', (count) => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        dayCount={count}
        events={[ALL_DAY]}
        expandedDate={WED}
      />,
    )
    expect(templates()[0]).toBe(['3rem', ...Array(count).fill('minmax(0, 1fr)')].join(' '))
  })

  it('stops applying once navigation moves the date out of range', async () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate={WED} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    const header = screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!
    expect(header.style.gridTemplateColumns).toBe(
      '3rem ' + Array(7).fill('minmax(0, 1fr)').join(' '),
    )
  })

  it('a clicked day header still expands its column as before, over expandedDate', async () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate={WED} />)
    await userEvent.click(screen.getByRole('button', { name: /^Mon 4$/ }))
    expect(templates()).toEqual(
      Array(3).fill(
        '3rem ' +
          ['minmax(0, 1fr)', 'minmax(0, 3fr)', ...Array(5).fill('minmax(0, 1fr)')].join(' '),
      ),
    )
    await userEvent.click(screen.getByRole('button', { name: /^Mon 4$/ }))
    expect(templates()).toEqual(Array(3).fill(weekTemplate(3, 7)))
  })

  it('leaves the header pressed state and chip detail to header clicks', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[
          {
            id: 'p',
            title: 'Planning',
            start: '2026-05-06T10:00:00',
            end: '2026-05-06T11:00:00',
            description: 'Quarterly goals',
          },
        ]}
        expandedDate={WED}
      />,
    )
    expect(screen.getByRole('button', { name: /^Wed 6$/ })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByText('Quarterly goals')).not.toBeInTheDocument()
  })

  it('maps a pointer to the day under it by each column’s real (unequal) box', async () => {
    const onCreate = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        dayCount={3}
        events={[]}
        hourCount={14}
        expandedDate={THU}
        onEventCreate={onCreate}
      />,
    )
    const cells = document.querySelectorAll('[data-drag-cell]')
    const [wedCol, thuCol, friCol] = [0, 14, 28].map((i) => cells[i]?.parentElement)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === wedCol) return rect(0, 80)
      if (this === thuCol) return rect(80, 240)
      return this === friCol ? rect(240, 320) : zeroRect
    })
    // x = 230 is Friday in equal thirds of 320px but inside the widened Thursday.
    fireEvent.pointerDown(cells[0], { pointerId: 1, clientY: 0 })
    fireEvent.pointerMove(cells[0], { pointerId: 1, clientX: 230, clientY: 0, shiftKey: true })
    fireEvent.pointerUp(cells[0], { pointerId: 1, shiftKey: true })
    await userEvent.type(screen.getByLabelText('Event title'), 'Span')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(
      onCreate.mock.calls.map((c) => new Date((c[0] as CalendarEvent).start).getDate()),
    ).toEqual([6, 7])
  })
})

describe('header expansion yields to prop changes (#355)', () => {
  const PLAIN_WEEK =
    '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)'

  const expandMon = () => userEvent.click(screen.getByRole('button', { name: /^Mon 4$/ }))
  const header = () => screen.getByRole('button', { name: /^Wed 6$/ }).parentElement!.style

  it('clears when expandedDate changes, so the app wins', async () => {
    const view = <WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} />
    const { rerender } = render(view)
    await expandMon()
    rerender(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate={WED} />)
    expect(templates()).toEqual(Array(3).fill(weekTemplate(3, 7)))
    await expandMon()
    rerender(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate={THU} />)
    expect(templates()[0]).toBe(weekTemplate(4, 7))
  })

  it('clears when expandedDate is cleared', async () => {
    const { rerender } = render(
      <WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} expandedDate={WED} />,
    )
    await expandMon()
    rerender(<WeekCalendarView defaultWeekStart={WED} events={[ALL_DAY]} />)
    expect(header().gridTemplateColumns).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('clears when the date prop moves the range', async () => {
    const { rerender } = render(<WeekCalendarView date={new Date(`${WED}T00:00:00`)} events={[]} />)
    await expandMon()
    expect(header().gridTemplateColumns).toBe(
      '3rem minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
    rerender(<WeekCalendarView date={new Date('2026-05-13T00:00:00')} events={[]} />)
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('clears when dayCount changes', async () => {
    const { rerender } = render(<WeekCalendarView defaultWeekStart={WED} events={[]} />)
    await expandMon()
    rerender(<WeekCalendarView defaultWeekStart={WED} dayCount={7} weekAlign="date" events={[]} />)
    expect(
      screen.getByRole('button', { name: /^Wed 6$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
    await userEvent.click(screen.getByRole('button', { name: /^Wed 6$/ }))
    rerender(<WeekCalendarView defaultWeekStart={WED} dayCount={3} events={[]} />)
    expect(header().gridTemplateColumns).toBe('3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)')
  })

  it('keeps the column a controlled date-select expands, through the parent echo', () => {
    function Controlled(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return <WeekCalendarView date={d} onDateChange={setD} events={[]} />
    }
    render(<Controlled />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('keeps a date-select expansion when the parent echoes the date in a later render', async () => {
    function Deferred(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return (
        <WeekCalendarView
          date={d}
          onDateChange={(n) => setTimeout(() => setD(n), 10)}
          events={[]}
        />
      )
    }
    render(<Deferred />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await screen.findByRole('button', { name: /^Wed 13$/ })
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('keeps a date-select expansion through a transition echo', async () => {
    function Transition(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return (
        <WeekCalendarView
          date={d}
          onDateChange={(n) => React.startTransition(() => setD(n))}
          events={[]}
        />
      )
    }
    render(<Transition />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await screen.findByRole('button', { name: /^Wed 13$/ })
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('clears when the parent answers a date-select with a different range', async () => {
    function Redirect(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return (
        <WeekCalendarView
          date={d}
          onDateChange={() => setD(new Date('2026-05-20T00:00:00'))}
          events={[]}
        />
      )
    }
    render(<Redirect />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await waitFor(() => expect(screen.getByRole('button', { name: /^Wed 20$/ })).toBeVisible())
    expect(
      screen.getByRole('button', { name: /^Wed 20$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('a select the parent ignored does not suppress a later date move after a header click', async () => {
    const ignore = (): void => {}
    const { rerender } = render(
      <WeekCalendarView date={new Date(`${WED}T00:00:00`)} onDateChange={ignore} events={[]} />,
    )
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await expandMon()
    rerender(
      <WeekCalendarView date={new Date('2026-05-13T00:00:00')} onDateChange={ignore} events={[]} />,
    )
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('a rejected select does not suppress a later app jump to that week after other nav', async () => {
    function Rejecting(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return (
        <>
          <button type="button" onClick={() => setD(new Date('2026-05-13T00:00:00'))}>
            jump
          </button>
          <WeekCalendarView date={d} onDateChange={() => {}} events={[]} />
        </>
      )
    }
    render(<Rejecting />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    await userEvent.click(screen.getByRole('button', { name: 'jump' }))
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('a toggled-off-and-on select column does not carry over a later deferred echo', async () => {
    function Manual(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      const [next, setNext] = React.useState<Date | null>(null)
      return (
        <>
          <button type="button" onClick={() => next && setD(next)}>
            echo
          </button>
          <WeekCalendarView date={d} onDateChange={setNext} events={[]} />
        </>
      )
    }
    render(<Manual />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await userEvent.click(screen.getByRole('button', { name: /^Wed 6$/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Wed 6$/ }))
    await userEvent.click(screen.getByRole('button', { name: 'echo' }))
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })
  it('a controlled parent that ignores a date-select leaves the grid plain (#358)', () => {
    render(
      <WeekCalendarView date={new Date(`${WED}T00:00:00`)} onDateChange={() => {}} events={[]} />,
    )
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    expect(header().gridTemplateColumns).toBe(PLAIN_WEEK)
  })

  it('an ignored date-select does not widen a column when the app later jumps to that week (#358)', async () => {
    function Ignoring(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return (
        <>
          <button type="button" onClick={() => setD(new Date('2026-05-12T00:00:00'))}>
            jump
          </button>
          <WeekCalendarView date={d} onDateChange={() => {}} events={[]} />
        </>
      )
    }
    render(<Ignoring />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await userEvent.click(screen.getByRole('button', { name: 'jump' }))
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(PLAIN_WEEK)
  })

  it('an ignored date-select within the visible week leaves the grid plain (#358)', () => {
    render(
      <WeekCalendarView date={new Date(`${WED}T00:00:00`)} onDateChange={() => {}} events={[]} />,
    )
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '8' } })
    expect(header().gridTemplateColumns).toBe(PLAIN_WEEK)
  })

  it('a date-select within the visible week expands once the parent applies it (#358)', () => {
    function Applying(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return <WeekCalendarView date={d} onDateChange={setD} events={[]} />
    }
    render(<Applying />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '8' } })
    expect(header().gridTemplateColumns).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr)',
    )
  })

  it('keeps a header expansion when the app moves date within the same week (#358)', async () => {
    const { rerender } = render(<WeekCalendarView date={new Date(`${WED}T00:00:00`)} events={[]} />)
    await expandMon()
    rerender(<WeekCalendarView date={new Date('2026-05-08T00:00:00')} events={[]} />)
    expect(header().gridTemplateColumns).toBe(
      '3rem minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('a parent that echoes the selected week start still widens the chosen day (#358)', () => {
    function Normalising(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return (
        <WeekCalendarView
          date={d}
          onDateChange={(n) =>
            setD(new Date(n.getFullYear(), n.getMonth(), n.getDate() - n.getDay()))
          }
          events={[]}
        />
      )
    }
    render(<Normalising />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(
      '3rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    )
  })

  it('an app jump to another day of the selected week does not widen (#358)', async () => {
    function Ignoring(): React.JSX.Element {
      const [d, setD] = React.useState(new Date(`${WED}T00:00:00`))
      return (
        <>
          <button type="button" onClick={() => setD(new Date('2026-05-12T00:00:00'))}>
            jump
          </button>
          <WeekCalendarView date={d} onDateChange={() => {}} events={[]} />
        </>
      )
    }
    render(<Ignoring />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    await userEvent.click(screen.getByRole('button', { name: 'jump' }))
    expect(
      screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style.gridTemplateColumns,
    ).toBe(PLAIN_WEEK)
  })

  it.each([
    ['dayCount', { dayCount: 4 as const }],
    ['weekAlign', { weekAlign: 'date' as const }],
    ['expandedDate', { expandedDate: '2026-05-14' }],
  ])(
    'a select echoed together with a %s change does not apply the stale index (#358)',
    (_n, extra) => {
      function Echoing(): React.JSX.Element {
        const [state, setState] = React.useState<{ d: Date } & Record<string, unknown>>({
          d: new Date(`${WED}T00:00:00`),
        })
        return (
          <WeekCalendarView
            date={state.d}
            onDateChange={(n) => setState({ d: n, ...extra })}
            events={[]}
            {...state}
          />
        )
      }
      render(<Echoing />)
      fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
      const cols = screen.getByRole('button', { name: /^Wed 13$/ }).parentElement!.style
        .gridTemplateColumns
      expect(cols).not.toContain('3fr')
    },
  )
})
