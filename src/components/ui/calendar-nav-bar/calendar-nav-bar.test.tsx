import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CalendarNavBar } from './calendar-nav-bar'

const date = new Date(2026, 4, 11) // Mon May 11 2026

describe('CalendarNavBar', () => {
  it('renders Previous week button', () => {
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeInTheDocument()
  })

  it('renders Next week button', () => {
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Next week' })).toBeInTheDocument()
  })

  it('← fires onDateChange with date − 7 days', async () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    await userEvent.click(screen.getByRole('button', { name: 'Previous week' }))
    const call = handler.mock.calls[0][0] as Date
    expect(call.toISOString().slice(0, 10)).toBe('2026-05-04')
  })

  it('→ fires onDateChange with date + 7 days', async () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    const call = handler.mock.calls[0][0] as Date
    expect(call.toISOString().slice(0, 10)).toBe('2026-05-18')
  })

  it('Day select shows current day value', () => {
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect((screen.getByLabelText('Day') as HTMLSelectElement).value).toBe('11')
  })

  it('Month select shows current month value (0-indexed)', () => {
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect((screen.getByLabelText('Month') as HTMLSelectElement).value).toBe('4')
  })

  it('Year select shows current year value', () => {
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect((screen.getByLabelText('Year') as HTMLSelectElement).value).toBe('2026')
  })

  it('Day change fires onDateChange with new date', () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '20' } })
    const call = handler.mock.calls[0][0] as Date
    expect(call.getDate()).toBe(20)
    expect(call.getMonth()).toBe(4)
    expect(call.getFullYear()).toBe(2026)
  })

  it('Month change fires onDateChange with correct date', () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '0' } })
    const call = handler.mock.calls[0][0] as Date
    expect(call.getMonth()).toBe(0)
    expect(call.getDate()).toBe(11)
  })

  it('Year change fires onDateChange with correct date', () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2027' } })
    const call = handler.mock.calls[0][0] as Date
    expect(call.getFullYear()).toBe(2027)
    expect(call.getDate()).toBe(11)
  })

  it('Feb 30 clamps to Feb 28 in non-leap year', () => {
    const march30 = new Date(2026, 2, 30)
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={march30} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '1' } })
    const call = handler.mock.calls[0][0] as Date
    expect(call.getDate()).toBe(28)
    expect(call.getMonth()).toBe(1)
  })

  it('Feb 30 clamps to Feb 29 in leap year', () => {
    const march30 = new Date(2028, 2, 30)
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={march30} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '1' } })
    const call = handler.mock.calls[0][0] as Date
    expect(call.getDate()).toBe(29)
    expect(call.getMonth()).toBe(1)
  })

  it('applies custom className', () => {
    const { container } = render(
      <CalendarNavBar currentDate={date} onDateChange={vi.fn()} className="custom-nav" />,
    )
    expect((container.firstChild as HTMLElement).className).toContain('custom-nav')
  })

  it('← passes source "prev" to onDateChange', async () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    await userEvent.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(handler.mock.calls[0][1]).toBe('prev')
  })

  it('→ passes source "next" to onDateChange', async () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    expect(handler.mock.calls[0][1]).toBe('next')
  })

  it('day select passes source "select" to onDateChange', () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '20' } })
    expect(handler.mock.calls[0][1]).toBe('select')
  })

  it('month select passes source "select" to onDateChange', () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '0' } })
    expect(handler.mock.calls[0][1]).toBe('select')
  })

  it('year select passes source "select" to onDateChange', () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    fireEvent.change(screen.getByLabelText('Year'), { target: { value: '2027' } })
    expect(handler.mock.calls[0][1]).toBe('select')
  })
})

describe('stepDays', () => {
  it('prev/next step by stepDays and name the step "day" for 1', async () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} stepDays={1} />)
    await userEvent.click(screen.getByRole('button', { name: 'Previous day' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
    const [prev, prevSource] = handler.mock.calls[0] as [Date, string]
    const [next, nextSource] = handler.mock.calls[1] as [Date, string]
    expect([prev.getMonth(), prev.getDate(), prevSource]).toEqual([4, 10, 'prev'])
    expect([next.getMonth(), next.getDate(), nextSource]).toEqual([4, 12, 'next'])
  })

  it('names the step "N days" for 2-6 and jumps N local days', async () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} stepDays={4} />)
    await userEvent.click(screen.getByRole('button', { name: 'Previous 4 days' }))
    await userEvent.click(screen.getByRole('button', { name: 'Next 4 days' }))
    expect((handler.mock.calls[0][0] as Date).getDate()).toBe(7)
    expect((handler.mock.calls[1][0] as Date).getDate()).toBe(15)
  })

  it('keeps the week labels and a 7-day step by default', () => {
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} stepDays={7} />)
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next week' })).toBeInTheDocument()
  })
})

describe('Today button', () => {
  it('renders Today button', () => {
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument()
  })

  it('Today button fires onDateChange with today date and source "today"', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 20, 10, 0, 0))
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} />)
    // Use fireEvent to avoid userEvent timer conflicts with vi.useFakeTimers
    fireEvent.click(screen.getByRole('button', { name: 'Today' }))
    const [calledDate, calledSource] = handler.mock.calls[0] as [Date, string]
    expect(calledDate.toISOString().slice(0, 10)).toBe('2026-05-20')
    expect(calledSource).toBe('today')
    vi.useRealTimers()
  })

  it('Today button is disabled when current week contains today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 13, 10, 0, 0)) // Wed May 13 — in same week as date (Mon May 11)
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled()
    vi.useRealTimers()
  })

  it('Today button is enabled when current week does not contain today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 20, 10, 0, 0)) // May 20 — different week
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Today' })).not.toBeDisabled()
    vi.useRealTimers()
  })

  it('with stepDays < 7, Today is disabled only when currentDate is today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 13, 10, 0, 0)) // Wed May 13
    const { rerender } = render(
      <CalendarNavBar currentDate={date} onDateChange={vi.fn()} stepDays={4} />,
    )
    // Mon May 11 shares Wed May 13's week, but a 4-day range anchored there is not today's.
    expect(screen.getByRole('button', { name: 'Today' })).not.toBeDisabled()
    rerender(
      <CalendarNavBar currentDate={new Date(2026, 4, 13)} onDateChange={vi.fn()} stepDays={4} />,
    )
    expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled()
    vi.useRealTimers()
  })

  it('prev arrow button appears before Today button in DOM order', () => {
    const { container } = render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} />)
    const buttons = Array.from(container.querySelectorAll('button'))
    const prevIdx = buttons.findIndex((b) => b.getAttribute('aria-label') === 'Previous week')
    const todayIdx = buttons.findIndex((b) => b.textContent?.trim() === 'Today')
    expect(prevIdx).toBeLessThan(todayIdx)
  })
})

describe('weekAlign', () => {
  it('"date" at 7 days disables Today only when currentDate is today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 10, 10, 0, 0)) // Sun May 10
    const { rerender } = render(
      <CalendarNavBar currentDate={date} onDateChange={vi.fn()} weekAlign="date" />,
    )
    // Mon May 11 shares Sun May 10's week, but a week anchored on May 11 excludes it.
    expect(screen.getByRole('button', { name: 'Today' })).not.toBeDisabled()
    rerender(
      <CalendarNavBar
        currentDate={new Date(2026, 4, 10)}
        onDateChange={vi.fn()}
        weekAlign="date"
      />,
    )
    expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled()
    vi.useRealTimers()
  })

  it('"sunday" (the default) keeps the same-week rule at 7 days', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 10, 10, 0, 0)) // Sun May 10
    render(<CalendarNavBar currentDate={date} onDateChange={vi.fn()} weekAlign="sunday" />)
    expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled()
    vi.useRealTimers()
  })

  it('"date" still steps 7 days', async () => {
    const handler = vi.fn()
    render(<CalendarNavBar currentDate={date} onDateChange={handler} weekAlign="date" />)
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    expect((handler.mock.calls[0][0] as Date).getDate()).toBe(18)
  })
})
