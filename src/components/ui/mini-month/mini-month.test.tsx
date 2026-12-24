import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FOCUS_BANDS } from '@/lib/focus'
import * as barrel from '../../../index'
import { MiniMonth, type MiniMonthHeaderContext } from './mini-month'

const dec6 = new Date(2026, 11, 6) // Sunday

describe('MiniMonth', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 10, 12))
  })
  afterEach(() => vi.useRealTimers())

  it('shows the month header and named day buttons', () => {
    render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    expect(screen.getByText('December 2026')).toHaveAttribute('aria-live', 'polite')
    const sel = screen.getByRole('button', { name: 'Sunday, December 6, 2026' })
    expect(sel).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Monday, December 7, 2026' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Thursday, December 10, 2026' })).toHaveAttribute(
      'aria-current',
      'date',
    )
    expect(screen.getByRole('button', { name: 'Friday, December 11, 2026' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('starts weeks on Sunday by default and Monday on request', () => {
    const { rerender } = render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    // Dec 1 2026 is a Tuesday: Sunday-start grid begins Nov 29 (the month-nav buttons have no
    // comma in their names, so index 0 is the first day)
    expect(screen.getAllByRole('button', { name: /,/ })[0]).toHaveAccessibleName(
      'Sunday, November 29, 2026',
    )
    rerender(<MiniMonth value={dec6} onValueChange={() => {}} weekStartsOn={1} />)
    expect(screen.getAllByRole('button', { name: /,/ })[0]).toHaveAccessibleName(
      'Monday, November 30, 2026',
    )
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('M')
  })

  it('selects a day, including an outside-month day', async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    render(<MiniMonth value={dec6} onValueChange={onValueChange} />)
    await user.click(screen.getByRole('button', { name: 'Monday, December 7, 2026' }))
    expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 11, 7))
    await user.click(screen.getByRole('button', { name: 'Sunday, November 29, 2026' }))
    expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 10, 29))
  })

  it('navigates months with the header buttons', async () => {
    const user = userEvent.setup()
    render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByText('January 2027')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(screen.getByText('November 2026')).toBeInTheDocument()
  })

  it('re-syncs the displayed month when the value moves to another month', () => {
    const { rerender } = render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    rerender(<MiniMonth value={new Date(2027, 2, 3)} onValueChange={() => {}} />)
    expect(screen.getByText('March 2027')).toBeInTheDocument()
  })

  it('keeps a browsed month when the value rerenders within its own month', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    rerender(<MiniMonth value={new Date(2026, 11, 7)} onValueChange={() => {}} />)
    expect(screen.getByText('January 2027')).toBeInTheDocument()
  })

  it('marks dates and highlights the range', () => {
    render(
      <MiniMonth
        value={dec6}
        onValueChange={() => {}}
        markedDates={[new Date(2026, 11, 8, 15)]}
        highlightRange={{ start: new Date(2026, 11, 7), end: new Date(2026, 11, 9) }}
      />,
    )
    const day = (n: number): HTMLElement =>
      screen.getByRole('button', { name: new RegExp(`December ${n}, 2026`) })
    expect(day(8)).toHaveAttribute('data-marked', 'true')
    expect(day(9)).not.toHaveAttribute('data-marked')
    for (const n of [7, 8, 9]) expect(day(n)).toHaveAttribute('data-in-range', 'true')
    expect(day(10)).not.toHaveAttribute('data-in-range')
    expect(day(6)).not.toHaveAttribute('data-in-range')
  })

  it('draws the two inset focus bands on every day and nav button, not a plain ring (#340)', () => {
    render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    const buttons = screen.getAllByRole('button')
    // Selected Dec 6 plus every other day (plain, outside-month, today) and prev / next.
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining(['Previous month', 'Next month']),
    )
    for (const button of buttons) {
      expect(button.className).toContain(
        'focus-visible:shadow-[inset_0_0_0_1px_rgb(var(--ring)),inset_0_0_0_3px_currentColor]',
      )
      expect(button.className).toContain('focus-visible:-outline-offset-2')
      expect(button.className).not.toContain('focus-visible:ring-2')
    }
  })

  it('gives every day a highlight-coloured focus outline in forced colours', () => {
    render(
      <MiniMonth
        value={dec6}
        onValueChange={() => {}}
        highlightRange={{ start: dec6, end: new Date(2026, 11, 9) }}
      />,
    )
    // Selected, in range, and plain.
    for (const name of [
      'Sunday, December 6, 2026',
      'Tuesday, December 8, 2026',
      'Tuesday, December 15, 2026',
    ])
      expect(screen.getByRole('button', { name })).toHaveClass(
        'forced-colors:focus-visible:outline-[color:Highlight]',
      )
  })

  it('uses a roving tabindex and arrow keys, crossing month boundaries', async () => {
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    render(<MiniMonth value={dec6} onValueChange={onValueChange} />)
    const sel = screen.getByRole('button', { name: 'Sunday, December 6, 2026' })
    expect(sel).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('button', { name: 'Monday, December 7, 2026' })).toHaveAttribute(
      'tabindex',
      '-1',
    )
    sel.focus()
    await user.keyboard('{ArrowRight}')
    const mon = screen.getByRole('button', { name: 'Monday, December 7, 2026' })
    expect(mon).toHaveFocus()
    expect(mon).toHaveAttribute('tabindex', '0')
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('button', { name: 'Monday, December 14, 2026' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}{ArrowUp}')
    expect(screen.getByRole('button', { name: 'Sunday, December 6, 2026' })).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}')
    expect(screen.getByText('November 2026')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sunday, November 8, 2026' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onValueChange).toHaveBeenLastCalledWith(new Date(2026, 10, 8))
  })

  it('ignores other keys', async () => {
    const user = userEvent.setup()
    render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    screen.getByRole('button', { name: 'Sunday, December 6, 2026' }).focus()
    await user.keyboard('a')
    expect(screen.getByRole('button', { name: 'Sunday, December 6, 2026' })).toHaveFocus()
  })

  it('puts the tab stop on the first of the month when the value is outside it', async () => {
    const user = userEvent.setup()
    render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByRole('button', { name: 'Friday, January 1, 2027' })).toHaveAttribute(
      'tabindex',
      '0',
    )
  })

  it('supports callback refs', () => {
    const ref = vi.fn()
    const { unmount } = render(<MiniMonth ref={ref} value={dec6} onValueChange={() => {}} />)
    expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement))
    unmount()
    expect(ref).toHaveBeenLastCalledWith(null)
  })

  it('forwards ref, className and props', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <MiniMonth ref={ref} value={dec6} onValueChange={() => {}} className="x" data-testid="mm" />,
    )
    expect(ref.current).toBe(screen.getByTestId('mm'))
    expect(ref.current).toHaveClass('x')
  })

  it('moves with Home, End, PageUp and PageDown', async () => {
    const user = userEvent.setup()
    render(<MiniMonth value={new Date(2026, 11, 9)} onValueChange={() => {}} />)
    screen.getByRole('button', { name: 'Wednesday, December 9, 2026' }).focus()
    await user.keyboard('{Home}')
    expect(screen.getByRole('button', { name: 'Sunday, December 6, 2026' })).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('button', { name: 'Saturday, December 12, 2026' })).toHaveFocus()
    await user.keyboard('{PageDown}')
    expect(screen.getByText('January 2027')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tuesday, January 12, 2027' })).toHaveFocus()
    await user.keyboard('{PageUp}{PageUp}')
    expect(screen.getByRole('button', { name: 'Thursday, November 12, 2026' })).toHaveFocus()
  })

  it('clamps the day when PageDown lands in a shorter month', async () => {
    const user = userEvent.setup()
    render(<MiniMonth value={new Date(2026, 0, 31)} onValueChange={() => {}} />)
    screen.getByRole('button', { name: 'Saturday, January 31, 2026' }).focus()
    await user.keyboard('{PageDown}')
    expect(screen.getByRole('button', { name: 'Saturday, February 28, 2026' })).toHaveFocus()
  })

  it('takes Home and End from the Monday row start when weekStartsOn is 1', async () => {
    const user = userEvent.setup()
    render(<MiniMonth value={new Date(2026, 11, 6)} onValueChange={() => {}} weekStartsOn={1} />)
    screen.getByRole('button', { name: 'Sunday, December 6, 2026' }).focus()
    await user.keyboard('{Home}')
    expect(screen.getByRole('button', { name: 'Monday, November 30, 2026' })).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('button', { name: 'Sunday, December 6, 2026' })).toHaveFocus()
  })

  it('sizes every control 44px and widens the root for size="touch"', () => {
    const { rerender } = render(
      <MiniMonth value={dec6} onValueChange={() => {}} data-testid="mm" />,
    )
    expect(screen.getByTestId('mm')).toHaveClass('w-64')
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveClass('size-8')
    rerender(<MiniMonth value={dec6} onValueChange={() => {}} data-testid="mm" size="touch" />)
    expect(screen.getByTestId('mm')).toHaveClass('w-[308px]')
    expect(screen.getByTestId('mm')).not.toHaveClass('w-64')
    for (const el of [
      screen.getByRole('button', { name: 'Next month' }),
      screen.getByRole('button', { name: 'Previous month' }),
      screen.getByRole('button', { name: 'Sunday, December 6, 2026' }),
      screen.getAllByRole('columnheader')[0],
    ]) {
      expect(el).toHaveClass('size-11')
      expect(el).not.toHaveClass('size-8')
    }
  })

  it('renders a custom header from the context and announces the month', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const seen: MiniMonthHeaderContext[] = []
    render(
      <MiniMonth
        value={dec6}
        onValueChange={onValueChange}
        renderHeader={(ctx) => {
          seen.push(ctx)
          return (
            <div data-testid="hdr">
              <span>{ctx.displayed.getMonth()}</span>
              <button type="button" onClick={() => ctx.showMonth(2028, 13)}>
                jump
              </button>
              <button type="button" onClick={ctx.showNextMonth}>
                fwd
              </button>
              <button type="button" onClick={ctx.showPreviousMonth}>
                back
              </button>
            </div>
          )
        }}
      />,
    )
    expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument()
    const live = screen.getByText('December 2026')
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveClass('sr-only')
    expect(seen[0]).toMatchObject({ label: 'December 2026', size: 'default' })
    await user.click(screen.getByRole('button', { name: 'fwd' }))
    expect(screen.getByText('January 2027')).toHaveClass('sr-only')
    await user.click(screen.getByRole('button', { name: 'back' }))
    expect(screen.getByText('December 2026')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'jump' }))
    expect(screen.getByText('February 2029')).toBeInTheDocument()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('exports FOCUS_BANDS from the barrel', () => {
    expect(barrel.FOCUS_BANDS).toBe(FOCUS_BANDS)
  })

  it('keeps the default header DOM and classes exactly (built from the same context)', () => {
    render(<MiniMonth value={dec6} onValueChange={() => {}} />)
    const step =
      'inline-flex size-8 items-center justify-center rounded-md hover:bg-muted ' + FOCUS_BANDS
    const header = screen.getByText('December 2026').parentElement as HTMLElement
    expect(header.className).toBe('mb-2 flex items-center justify-between')
    expect([...header.children].map((c) => c.tagName)).toEqual(['BUTTON', 'DIV', 'BUTTON'])
    expect(header.children[0]).toHaveAttribute('aria-label', 'Previous month')
    expect(header.children[0]).toHaveAttribute('class', step)
    expect(header.children[1]).toHaveAttribute('class', 'text-sm font-medium')
    expect(header.children[1]).toHaveAttribute('aria-live', 'polite')
    expect(header.children[2]).toHaveAttribute('aria-label', 'Next month')
    expect(header.children[2]).toHaveAttribute('class', step)
  })

  it('builds the grid, picks and PageUp/PageDown in a year below 100 without mapping to 19xx', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <MiniMonth
        value={dec6}
        onValueChange={onValueChange}
        renderHeader={(ctx) => (
          <button type="button" onClick={() => ctx.showMonth(50, 2)}>
            go
          </button>
        )}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'go' }))
    expect(screen.getByText('March 50', { exact: false })).toHaveClass('sr-only')
    const cells = screen.getAllByRole('button', { name: /,/ })
    expect(cells[0].getAttribute('aria-label')).toMatch(/ (February|March) \d+, 50$/)
    for (const cell of cells) expect(cell.getAttribute('aria-label')).not.toMatch(/19\d\d$/)
    const day = cells.find((c) => c.getAttribute('aria-label')?.includes('March 15, '))!
    await user.click(day)
    const picked = onValueChange.mock.calls[0][0] as Date
    expect([picked.getFullYear(), picked.getMonth(), picked.getDate()]).toEqual([50, 2, 15])
  })

  it('moves a month with PageDown and PageUp inside a year below 100', async () => {
    const user = userEvent.setup()
    render(
      <MiniMonth
        value={new Date(2026, 0, 31)}
        onValueChange={() => {}}
        renderHeader={(ctx) => (
          <button type="button" onClick={() => ctx.showMonth(50, 0)}>
            go
          </button>
        )}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'go' }))
    const jan31 = screen
      .getAllByRole('button', { name: /,/ })
      .find((c) => c.getAttribute('aria-label')?.includes('January 31, 50'))!
    jan31.focus()
    await user.keyboard('{PageDown}')
    expect(screen.getByRole('button', { name: /February 28, 50$/ })).toHaveFocus()
    await user.keyboard('{PageUp}{PageUp}')
    expect(screen.getByRole('button', { name: /December 28, 49$/ })).toHaveFocus()
  })
})
