import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { WeekCalendarView } from './week-calendar-view'

/*
 * #363: `onExpandedDayChange(date | null)` reports the header expansion: the expanded column's
 * local day (a Date at local midnight), or null once none is expanded.
 */

const WED = '2026-05-06'
const day = (iso: string): Date => new Date(`${iso}T00:00:00`)
const header = (name: RegExp) => screen.getByRole('button', { name })

describe('onExpandedDayChange (#363)', () => {
  it('does not fire on the initial render', () => {
    const spy = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />)
    expect(spy).not.toHaveBeenCalled()
  })

  it('does not fire for a parent-driven expandedDate', () => {
    const spy = vi.fn()
    const { rerender } = render(
      <WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />,
    )
    rerender(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[]}
        expandedDate={WED}
        onExpandedDayChange={spy}
      />,
    )
    expect(spy).not.toHaveBeenCalled()
  })

  it('fires with the day on a header click, and null on clicking it again', async () => {
    const spy = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />)
    await userEvent.click(header(/^Mon 4$/))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenLastCalledWith(day('2026-05-04'))
    await userEvent.click(header(/^Mon 4$/))
    expect(spy).toHaveBeenCalledTimes(2)
    expect(spy).toHaveBeenLastCalledWith(null)
  })

  it('fires once per move when another header is clicked', async () => {
    const spy = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />)
    await userEvent.click(header(/^Mon 4$/))
    await userEvent.click(header(/^Tue 5$/))
    expect(spy.mock.calls).toEqual([[day('2026-05-04')], [day('2026-05-05')]])
  })

  it('fires null when expandedDate changes and clears a header expansion', async () => {
    const spy = vi.fn()
    const { rerender } = render(
      <WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />,
    )
    await userEvent.click(header(/^Mon 4$/))
    rerender(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[]}
        expandedDate={WED}
        onExpandedDayChange={spy}
      />,
    )
    expect(spy.mock.calls).toEqual([[day('2026-05-04')], [null]])
  })

  it.each([
    ['dayCount', { dayCount: 4 as const }],
    ['weekAlign', { weekAlign: 'date' as const }],
  ])('fires null when %s changes and clears it', async (_name, extra) => {
    const spy = vi.fn()
    const { rerender } = render(
      <WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />,
    )
    await userEvent.click(header(/^Mon 4$/))
    rerender(
      <WeekCalendarView defaultWeekStart={WED} {...extra} events={[]} onExpandedDayChange={spy} />,
    )
    expect(spy.mock.calls).toEqual([[day('2026-05-04')], [null]])
  })

  it('fires null when a date prop moves the range and clears it', async () => {
    const spy = vi.fn()
    const { rerender } = render(
      <WeekCalendarView date={day(WED)} events={[]} onExpandedDayChange={spy} />,
    )
    await userEvent.click(header(/^Mon 4$/))
    rerender(<WeekCalendarView date={day('2026-05-13')} events={[]} onExpandedDayChange={spy} />)
    expect(spy.mock.calls).toEqual([[day('2026-05-04')], [null]])
  })

  it('fires the chosen day for a nav select, and null for a prev / next', async () => {
    const spy = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    expect(spy).toHaveBeenLastCalledWith(day('2026-05-13'))
    await userEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(spy).toHaveBeenLastCalledWith(null)
    expect(spy).toHaveBeenCalledTimes(2)
  })

  it('fires a controlled nav select once the parent echoes the date', () => {
    const spy = vi.fn()
    function Controlled(): React.JSX.Element {
      const [d, setD] = React.useState(day(WED))
      return <WeekCalendarView date={d} onDateChange={setD} events={[]} onExpandedDayChange={spy} />
    }
    render(<Controlled />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    expect(spy.mock.calls).toEqual([[day('2026-05-13')]])
  })

  it('does not fire when a nav step runs with nothing expanded', async () => {
    const spy = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onExpandedDayChange={spy} />)
    await userEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(spy).not.toHaveBeenCalled()
  })
})
