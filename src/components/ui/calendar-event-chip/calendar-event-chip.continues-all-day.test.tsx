import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CalendarEventChip, type CalendarEvent } from './calendar-event-chip'
import { ChipContinuesAllDayContext } from './continues-all-day'
import { ChipDrawnMinutesContext } from './drawn-minutes'

// #381: a multi-day event's middle-day piece runs midnight to midnight. Its chip says it
// continues all day, never the zero-length-sounding "12:00–12:00 AM".

const piece: CalendarEvent = {
  id: 'conf:overflow:2026-05-05',
  title: 'Conference',
  start: '2026-05-05T00:00:00',
  end: '2026-05-06T00:00:00',
}

/** The whole event the piece continues (#427): Mon 4 May 20:00 to Thu 7 May 08:00, local. */
const whole = { start: '2026-05-04T20:00:00', end: '2026-05-07T08:00:00' } as const

const gridStyle: React.CSSProperties = {
  position: 'absolute',
  top: '0%',
  height: '100%',
  left: 'calc(0% + 1px)',
  width: 'calc(25% - 2px)',
}

function renderPiece(
  props: Partial<React.ComponentProps<typeof CalendarEventChip>> = {},
  continues = true,
): ReturnType<typeof render> {
  return render(
    <ChipContinuesAllDayContext.Provider value={continues ? whole : null}>
      <CalendarEventChip event={piece} style={gridStyle} {...props} />
    </ChipContinuesAllDayContext.Provider>,
  )
}

describe('CalendarEventChip continuing all day (#381)', () => {
  it('names the chip "<title>, continues all day, <day>"', () => {
    renderPiece()
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /^Conference ?, continues all day ?, Tuesday, May 5$/,
    )
  })

  it('shows no start time or time range on the chip', () => {
    renderPiece()
    const trigger = screen.getByRole('button', { name: /conference/i })
    expect(trigger).not.toHaveTextContent(/12:00/)
  })

  it('in 24-hour mode too', () => {
    renderPiece({ use24h: true })
    const trigger = screen.getByRole('button', { name: /conference/i })
    expect(trigger).toHaveAccessibleName(/^Conference ?, continues all day ?, Tuesday, May 5$/)
    expect(trigger).not.toHaveTextContent(/00:00/)
  })

  it('in an expanded column it still reads as continuing, not as a range', () => {
    renderPiece({ expanded: true })
    const trigger = screen.getByRole('button', { name: /conference/i })
    expect(trigger).toHaveAccessibleName(/^Conference ?, continues all day ?, Tuesday, May 5$/)
    expect(trigger).not.toHaveTextContent(/12:00/)
  })

  it('keeps its locked and selected cues after the label', () => {
    renderPiece({ event: { ...piece, locked: true }, selected: true })
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /^Conference ?, continues all day ?, Tuesday, May 5 ?, locked ?, selected$/,
    )
  })

  it('under a fixed window clip too', () => {
    render(
      <ChipContinuesAllDayContext.Provider value={whole}>
        <ChipDrawnMinutesContext.Provider value={480}>
          <CalendarEventChip event={piece} style={gridStyle} />
        </ChipDrawnMinutesContext.Provider>
      </ChipContinuesAllDayContext.Provider>,
    )
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /^Conference ?, continues all day ?, Tuesday, May 5$/,
    )
  })

  it('says it continues all day in the popover, with the title', async () => {
    renderPiece()
    await userEvent.click(screen.getByRole('button', { name: /conference/i }))
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Continues all day')).toBeInTheDocument()
    expect(dialog).not.toHaveTextContent(/12:00/)
  })

  // #427: the strip is too narrow to say when the event runs, so the popover does.
  it("shows the whole event's local range under it, weekday and date at each end", async () => {
    renderPiece()
    await userEvent.click(screen.getByRole('button', { name: /conference/i }))
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Mon 4, 8:00 PM – Thu 7, 8:00 AM')).toBeInTheDocument()
  })

  it('in 24-hour mode the range is 24-hour too', async () => {
    renderPiece({ use24h: true })
    await userEvent.click(screen.getByRole('button', { name: /conference/i }))
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Mon 4, 20:00 – Thu 7, 08:00')).toBeInTheDocument()
  })

  it("reads each end's local day and clock from the parsed instant, not the written digits", async () => {
    // 2026-05-05T02:30Z is Mon 4, 10:30 PM in New York (the unit-test zone).
    render(
      <ChipContinuesAllDayContext.Provider
        value={{ start: '2026-05-05T02:30:00Z', end: '2026-05-07T16:05:00Z' }}
      >
        <CalendarEventChip event={piece} style={gridStyle} />
      </ChipContinuesAllDayContext.Provider>,
    )
    await userEvent.click(screen.getByRole('button', { name: /conference/i }))
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Mon 4, 10:30 PM – Thu 7, 12:05 PM')).toBeInTheDocument()
  })

  it('keeps the range out of the chip and its name', () => {
    renderPiece()
    const trigger = screen.getByRole('button', { name: /conference/i })
    expect(trigger).toHaveAccessibleName(/^Conference ?, continues all day ?, Tuesday, May 5$/)
    expect(trigger).not.toHaveTextContent(/Mon|Thu/)
  })

  it('outside the context the same midnight-to-midnight chip reads its time range', () => {
    renderPiece({}, false)
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /12:00.12:00 AM/,
    )
  })
})
