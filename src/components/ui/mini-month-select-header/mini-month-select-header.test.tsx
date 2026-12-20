import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MiniMonth, type MiniMonthSize } from '../mini-month'
import { MiniMonthSelectHeader, miniMonthYearOptions } from './mini-month-select-header'

const dec6 = new Date(2026, 11, 6)

interface PickerProps {
  readonly size?: MiniMonthSize
  readonly yearSpan?: number
  readonly currentYear?: number
  readonly onValueChange?: (d: Date) => void
}

describe('miniMonthYearOptions', () => {
  it('lists the span either side, plus a shown year outside it', () => {
    const inside = miniMonthYearOptions(2026, 2026)
    expect(inside).toHaveLength(21)
    expect(inside[0]).toBe(2016)
    expect(inside[20]).toBe(2036)
    expect(miniMonthYearOptions(2026, 2010)).toEqual([2010, ...inside])
    expect(miniMonthYearOptions(2026, 2040)).toEqual([...inside, 2040])
    expect(miniMonthYearOptions(2026, 2026, 1)).toEqual([2025, 2026, 2027])
    expect(miniMonthYearOptions(2026, 2026, 1.9)).toEqual([2025, 2026, 2027])
    expect(miniMonthYearOptions(2026, 2026, -3)).toEqual([2026])
    expect(miniMonthYearOptions(2026, 2026, Infinity)).toEqual(inside)
    expect(miniMonthYearOptions(2026, 2026, NaN)).toEqual(inside)
    expect(miniMonthYearOptions(2026.7, 2026.2, 1)).toEqual([2025, 2026, 2027])
    expect(miniMonthYearOptions(2026, 2040.9, 1)).toEqual([2025, 2026, 2027, 2040])
  })
})

describe('MiniMonthSelectHeader', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 10, 12))
  })
  afterEach(() => vi.useRealTimers())

  function Picker(props: PickerProps): React.JSX.Element {
    return (
      <MiniMonth
        value={dec6}
        onValueChange={props.onValueChange ?? (() => {})}
        size={props.size}
        renderHeader={(ctx) => (
          <MiniMonthSelectHeader
            {...ctx}
            yearSpan={props.yearSpan}
            currentYear={props.currentYear}
          />
        )}
      />
    )
  }

  it('shows month and year selects and steps with the arrows, never reporting a value', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Picker onValueChange={onValueChange} />)
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveTextContent('December')
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveTextContent('2026')
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveTextContent('January')
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveTextContent('2027')
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveTextContent('December')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('changes the displayed month and year from the selects', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Picker onValueChange={onValueChange} />)
    await user.click(screen.getByRole('combobox', { name: 'Month' }))
    await user.click(screen.getByRole('option', { name: 'March' }))
    expect(screen.getByText('March 2026')).toHaveClass('sr-only')
    await user.click(screen.getByRole('combobox', { name: 'Year' }))
    await user.click(screen.getByRole('option', { name: '2030' }))
    expect(screen.getByText('March 2030')).toBeInTheDocument()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('sizes the controls to the picker and honours yearSpan', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<Picker yearSpan={1} />)
    expect(screen.getByRole('combobox', { name: 'Month' })).toHaveClass('h-8')
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveClass('size-8')
    await user.click(screen.getByRole('combobox', { name: 'Year' }))
    expect(screen.getAllByRole('option')).toHaveLength(3)
    await user.keyboard('{Escape}')
    rerender(<Picker size="touch" />)
    expect(screen.getByRole('combobox', { name: 'Year' })).toHaveClass('h-11')
    expect(screen.getByRole('button', { name: 'Next month' })).toHaveClass('size-11')
  })

  it('forwards ref, className and props, keeping mb-2', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <MiniMonth
        value={dec6}
        onValueChange={() => {}}
        renderHeader={(ctx) => (
          <MiniMonthSelectHeader {...ctx} ref={ref} className="x" data-testid="hdr" />
        )}
      />,
    )
    expect(ref.current).toBe(screen.getByTestId('hdr'))
    expect(ref.current).toHaveClass('x', 'mb-2')
  })

  it('centres the year list on currentYear', async () => {
    const user = userEvent.setup()
    render(<Picker currentYear={2100} yearSpan={1} />)
    await user.click(screen.getByRole('combobox', { name: 'Year' }))
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      '2026',
      '2099',
      '2100',
      '2101',
    ])
  })
})
