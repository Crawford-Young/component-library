import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CalendarEventChip, type CalendarEvent } from './calendar-event-chip'
import { ChipContinuesAllDayContext } from './continues-all-day'

// The trigger's name says which day the event is on and whether it is completed.

const event: CalendarEvent = {
  id: 'dentist',
  title: 'Dentist',
  start: '2026-12-30T14:00:00',
  end: '2026-12-30T15:00:00',
}

const gridStyle: React.CSSProperties = { position: 'absolute', top: '58%', height: '4%' }

const trigger = (): HTMLElement => screen.getByRole('button', { name: /^Dentist/ })

describe('CalendarEventChip spoken date', () => {
  it('names the day after the time range on a listed chip', () => {
    render(<CalendarEventChip event={event} style={{}} expanded />)
    expect(trigger()).toHaveAccessibleName(/^Dentist ?2:00–3:00 PM ?, Wednesday, December 30$/)
  })

  it('names the day after the sr-only range on a grid chip', () => {
    render(<CalendarEventChip event={event} style={gridStyle} />)
    expect(trigger()).toHaveAccessibleName(/^Dentist ?, 2:00–3:00 PM ?, Wednesday, December 30$/)
  })

  it("uses the viewer's local day of the instant, not the string's digits", () => {
    // 2026-12-31T03:00Z is 30 December, 10 PM, in America/New_York (the suite's zone).
    render(
      <CalendarEventChip
        event={{ ...event, start: '2026-12-31T03:00:00Z', end: '2026-12-31T04:00:00Z' }}
        style={{}}
        expanded
      />,
    )
    expect(trigger()).toHaveAccessibleName(/Wednesday, December 30$/)
  })

  it('says completed, then locked, then selected, after the day', () => {
    render(
      <CalendarEventChip
        event={{ ...event, completed: true, locked: true }}
        style={{}}
        expanded
        selected
      />,
    )
    expect(trigger()).toHaveAccessibleName(/December 30 ?, completed ?, locked ?, selected$/)
  })

  it('does not say completed otherwise', () => {
    render(<CalendarEventChip event={{ ...event, completed: false }} style={{}} />)
    expect(trigger()).not.toHaveAccessibleName(/completed/)
  })

  it('names the day of a piece that continues all day, once', () => {
    render(
      <ChipContinuesAllDayContext.Provider
        value={{ start: '2026-12-29T20:00:00', end: '2027-01-01T08:00:00' }}
      >
        <CalendarEventChip
          event={{ ...event, start: '2026-12-30T00:00:00', end: '2026-12-31T00:00:00' }}
          style={gridStyle}
        />
      </ChipContinuesAllDayContext.Provider>,
    )
    expect(trigger()).toHaveAccessibleName(
      /^Dentist ?, continues all day ?, Wednesday, December 30$/,
    )
  })

  it('keeps the popover named by the bare title', async () => {
    const user = userEvent.setup()
    render(<CalendarEventChip event={{ ...event, completed: true }} style={{}} />)
    await user.click(trigger())
    expect(screen.getByRole('dialog', { name: 'Dentist' })).toBeInTheDocument()
  })
})
