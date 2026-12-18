import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CALENDAR_VIEW_DAY_COUNTS, CalendarViewSwitcher } from './calendar-view-switcher'

describe('CalendarViewSwitcher', () => {
  it('exposes the day counts', () => {
    expect(CALENDAR_VIEW_DAY_COUNTS).toEqual({ day: 1, '4day': 4, week: 7 })
  })

  it('renders a named radiogroup of all four views in order', () => {
    render(<CalendarViewSwitcher value="week" onValueChange={() => {}} />)
    expect(screen.getByRole('radiogroup', { name: 'Calendar view' })).toBeInTheDocument()
    const names = screen.getAllByRole('radio').map((r) => r.textContent)
    expect(names).toEqual(['Day', '4 days', 'Week', 'Month'])
    expect(screen.getByRole('radio', { name: 'Week' })).toHaveAttribute('aria-checked', 'true')
  })

  it('lets a consumer aria-label override the default name', () => {
    render(<CalendarViewSwitcher value="week" onValueChange={() => {}} aria-label="Switch view" />)
    expect(screen.getByRole('radiogroup', { name: 'Switch view' })).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Calendar view' })).not.toBeInTheDocument()
  })

  it('calls onValueChange with the picked view', async () => {
    const onValueChange = vi.fn()
    render(<CalendarViewSwitcher value="week" onValueChange={onValueChange} />)
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Month' }))
    expect(onValueChange).toHaveBeenCalledWith('month')
  })

  it('ignores deselecting the current view', async () => {
    const onValueChange = vi.fn()
    render(<CalendarViewSwitcher value="week" onValueChange={onValueChange} />)
    await userEvent.setup().click(screen.getByRole('radio', { name: 'Week' }))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('honours views and labels', () => {
    render(
      <CalendarViewSwitcher
        value="day"
        onValueChange={() => {}}
        views={['day', 'month']}
        labels={{ day: 'Today' }}
      />,
    )
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Today', 'Month'])
  })

  it('forwards ref, className and size', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <CalendarViewSwitcher
        ref={ref}
        value="day"
        onValueChange={() => {}}
        size="touch"
        className="x"
      />,
    )
    expect(ref.current).toBe(screen.getByRole('radiogroup'))
    expect(ref.current).toHaveClass('x')
    expect(screen.getByRole('radio', { name: 'Day' })).toHaveClass('h-24')
  })
})
