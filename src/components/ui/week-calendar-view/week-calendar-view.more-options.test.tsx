import * as React from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WeekCalendarView, type WeekCalendarViewProps } from '@/components/ui/week-calendar-view'

const LATE_FORM_MS = 50

function renderWeek(props: Partial<WeekCalendarViewProps> = {}) {
  return render(
    <WeekCalendarView
      defaultWeekStart="2026-05-03"
      events={[]}
      hourStart={8}
      hourCount={14}
      hourHeight={56}
      onEventCreate={vi.fn()}
      {...props}
    />,
  )
}

/** A click on Sunday's first row: 08:00-08:15 on 2026-05-03. */
function openBox(): void {
  const row = document.querySelectorAll('[data-drag-cell]')[0]!
  fireEvent.pointerDown(row, { pointerId: 1, clientY: 0 })
  fireEvent.pointerUp(row, { pointerId: 1 })
}

const moreOptions = () => screen.getByRole('button', { name: 'More options' })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('WeekCalendarView onCreateMoreOptions', () => {
  it('shows no button without the prop', () => {
    renderWeek()
    openBox()
    expect(screen.getByLabelText('Event title')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'More options' })).not.toBeInTheDocument()
  })

  it('closes the box and hands over the slot and everything typed, creating nothing', async () => {
    const onCreateMoreOptions = vi.fn()
    const onEventCreate = vi.fn()
    renderWeek({
      onCreateMoreOptions,
      onEventCreate,
      createActivityOptions: [{ id: 'act-1', label: 'Deep work', color: 'blue' }],
    })
    openBox()
    await userEvent.click(screen.getByRole('combobox', { name: 'Activity' }))
    await userEvent.click(within(await screen.findByRole('listbox')).getByText('Deep work'))
    const title = screen.getByLabelText('Event title')
    await userEvent.clear(title)
    await userEvent.type(title, 'Lunch')
    await userEvent.type(screen.getByLabelText('Location'), 'Cafe')
    await userEvent.type(screen.getByLabelText('Description'), 'Bring notes')
    await userEvent.click(moreOptions())
    expect(onCreateMoreOptions).toHaveBeenCalledOnce()
    expect(onCreateMoreOptions).toHaveBeenCalledWith({
      title: 'Lunch',
      start: '2026-05-03T08:00:00',
      end: '2026-05-03T08:15:00',
      allDay: undefined,
      color: 'blue',
      location: 'Cafe',
      description: 'Bring notes',
      activityId: 'act-1',
      dayCount: 1,
    })
    expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()
    expect(onEventCreate).not.toHaveBeenCalled()
    expect(document.querySelectorAll('[data-event-id]')).toHaveLength(0)
  })

  it('works in the day view, takes an untouched title and an app label', async () => {
    const onCreateMoreOptions = vi.fn()
    renderWeek({ dayCount: 1, onCreateMoreOptions, createMoreOptionsLabel: 'All details' })
    openBox()
    await userEvent.click(screen.getByRole('button', { name: 'All details' }))
    expect(onCreateMoreOptions).toHaveBeenCalledWith(
      expect.objectContaining({ title: '', start: '2026-05-03T08:00:00', dayCount: 1 }),
    )
  })

  it('a Shift+drag over two days hands over the first day once, with the day count', async () => {
    const onCreateMoreOptions = vi.fn()
    renderWeek({ onCreateMoreOptions })
    const rows = document.querySelectorAll('[data-drag-cell]')
    const monday = rows[14]!.parentElement
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this === monday ? new DOMRect(100, 0, 100, 500) : new DOMRect(0, 0, 0, 0)
    })
    fireEvent.pointerDown(rows[0]!, { pointerId: 1, clientY: 0 })
    fireEvent.pointerMove(rows[0]!, { pointerId: 1, clientX: 150, clientY: 0, shiftKey: true })
    fireEvent.pointerUp(rows[0]!, { pointerId: 1, shiftKey: true })
    await userEvent.click(moreOptions())
    expect(onCreateMoreOptions).toHaveBeenCalledOnce()
    expect(onCreateMoreOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        start: '2026-05-03T08:00:00',
        end: '2026-05-03T08:15:00',
        dayCount: 2,
      }),
    )
  })

  it('does not call a controlled open dismissed', async () => {
    const onCreateRequestDismiss = vi.fn()
    const onCreateMoreOptions = vi.fn()
    const props = { onCreateMoreOptions, onCreateRequestDismiss }
    const { rerender } = renderWeek(props)
    rerender(
      <WeekCalendarView
        defaultWeekStart="2026-05-03"
        events={[]}
        onEventCreate={vi.fn()}
        {...props}
        createRequest={{
          slot: { start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
          draft: { title: 'Copy' },
        }}
      />,
    )
    await userEvent.click(moreOptions())
    expect(onCreateMoreOptions).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Copy', start: '2026-05-04T09:00:00' }),
    )
    expect(onCreateRequestDismiss).not.toHaveBeenCalled()
  })

  it.each([
    ['at once', 0],
    ['later', LATE_FORM_MS],
  ])('leaves focus to an app form that opens %s', async (_when, delay) => {
    function App(): React.JSX.Element {
      const [open, setOpen] = React.useState(false)
      return (
        <>
          <WeekCalendarView
            defaultWeekStart="2026-05-03"
            events={[]}
            onEventCreate={vi.fn()}
            onCreateMoreOptions={() => {
              if (delay === 0) setOpen(true)
              else setTimeout(() => setOpen(true), delay)
            }}
          />
          {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a consumer doing this is the case under test */}
          {open && <input aria-label="App title" autoFocus />}
        </>
      )
    }
    render(<App />)
    const control = screen.getByRole('button', { name: 'New event on Sunday, May 3' })
    control.focus()
    await userEvent.keyboard('{Enter}')
    const grid = vi.spyOn(control, 'focus')
    moreOptions().focus()
    await userEvent.keyboard('{Enter}')
    const field = await screen.findByLabelText('App title')
    await waitFor(() => expect(field).toHaveFocus())
    await act(() => new Promise((resolve) => setTimeout(resolve, LATE_FORM_MS)))
    expect(field).toHaveFocus()
    expect(grid).not.toHaveBeenCalled()
  })
})
