import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CalendarEventChip, type CalendarEvent } from './calendar-event-chip'

const EVENT: CalendarEvent = {
  id: '1',
  title: 'Standup',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T10:00:00',
}

describe('popover focus on Edit and Cancel', () => {
  it('goes to Title on Edit and back to Edit on Cancel', async () => {
    const user = userEvent.setup()
    render(<CalendarEventChip event={EVENT} style={{}} onEdit={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /^Standup/ }))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByLabelText('Title')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus()
  })

  it('does not move focus to Edit when the popover reopens', async () => {
    const user = userEvent.setup()
    // A first button before Edit, so the popover's own open focus lands elsewhere.
    render(
      <CalendarEventChip event={EVENT} style={{}} onEdit={vi.fn()} onToggleComplete={vi.fn()} />,
    )
    const trigger = screen.getByRole('button', { name: /^Standup/ })
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.keyboard('{Escape}')
    await user.click(trigger)
    expect(screen.getByRole('button', { name: 'Edit' })).not.toHaveFocus()
  })
})
