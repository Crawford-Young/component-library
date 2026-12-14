import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CalendarEventChip, type CalendarEvent } from './calendar-event-chip'

const event: CalendarEvent = {
  id: 'e1',
  title: 'Team standup',
  start: '2026-05-05T10:00:00.000Z',
  end: '2026-05-05T11:00:00.000Z',
  color: 'default',
}

describe('CalendarEventChip forced colours (#426)', () => {
  it('draws a 1px CanvasText border on its root there, and none otherwise', () => {
    render(<CalendarEventChip event={event} style={{}} />)
    const root = screen.getByRole('button', { name: /^team standup/i }).parentElement!
    expect(root).toHaveClass(
      'forced-colors:border',
      'forced-colors:border-[color:CanvasText]',
      'forced-colors:px-[3px]',
    )
    expect(root).not.toHaveClass('border')
  })
})
