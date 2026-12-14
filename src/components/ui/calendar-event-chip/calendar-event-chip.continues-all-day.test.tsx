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
    <ChipContinuesAllDayContext.Provider value={continues}>
      <CalendarEventChip event={piece} style={gridStyle} {...props} />
    </ChipContinuesAllDayContext.Provider>,
  )
}

describe('CalendarEventChip continuing all day (#381)', () => {
  it('names the chip "<title>, continues all day"', () => {
    renderPiece()
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /^Conference ?, continues all day$/,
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
    expect(trigger).toHaveAccessibleName(/^Conference ?, continues all day$/)
    expect(trigger).not.toHaveTextContent(/00:00/)
  })

  it('in an expanded column it still reads as continuing, not as a range', () => {
    renderPiece({ expanded: true })
    const trigger = screen.getByRole('button', { name: /conference/i })
    expect(trigger).toHaveAccessibleName(/^Conference ?, continues all day$/)
    expect(trigger).not.toHaveTextContent(/12:00/)
  })

  it('keeps its locked and selected cues after the label', () => {
    renderPiece({ event: { ...piece, locked: true }, selected: true })
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /^Conference ?, continues all day ?, locked ?, selected$/,
    )
  })

  it('under a fixed window clip too', () => {
    render(
      <ChipContinuesAllDayContext.Provider value>
        <ChipDrawnMinutesContext.Provider value={480}>
          <CalendarEventChip event={piece} style={gridStyle} />
        </ChipDrawnMinutesContext.Provider>
      </ChipContinuesAllDayContext.Provider>,
    )
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /^Conference ?, continues all day$/,
    )
  })

  it('says it continues all day in the popover, with the title', async () => {
    renderPiece()
    await userEvent.click(screen.getByRole('button', { name: /conference/i }))
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('continues all day')).toBeInTheDocument()
    expect(dialog).not.toHaveTextContent(/12:00/)
  })

  it('outside the context the same midnight-to-midnight chip reads its time range', () => {
    renderPiece({}, false)
    expect(screen.getByRole('button', { name: /conference/i })).toHaveAccessibleName(
      /12:00.12:00 AM/,
    )
  })
})
