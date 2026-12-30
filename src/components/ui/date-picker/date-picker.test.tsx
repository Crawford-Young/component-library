import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enUS, fr } from 'react-day-picker/locale'
import { Calendar, DatePicker, DateRangePicker } from './date-picker'

describe('Calendar', () => {
  it('renders a calendar grid', () => {
    render(<Calendar mode="single" />)
    expect(screen.getByRole('grid')).toBeInTheDocument()
  })

  it('applies custom className', () => {
    const { container } = render(<Calendar mode="single" className="test-class" />)
    expect((container.firstChild as HTMLElement).className).toContain('test-class')
  })

  it('opens month dropdown and selects an option', async () => {
    const user = userEvent.setup()
    render(
      <Calendar
        mode="single"
        captionLayout="dropdown"
        startMonth={new Date(2020, 0, 1)}
        endMonth={new Date(2030, 11, 31)}
      />,
    )
    expect(screen.getByRole('grid')).toBeInTheDocument()
    const monthBtn = screen.getByRole('button', { name: /choose the month/i })
    await user.click(monthBtn)
    await waitFor(() => expect(monthBtn).toHaveAttribute('aria-expanded', 'true'))
    const dropdownBtns = Array.from(
      monthBtn.parentElement?.querySelectorAll('button') ?? [],
    ).filter((b) => b !== monthBtn)
    expect(dropdownBtns.length).toBeGreaterThan(0)
    await user.click(dropdownBtns[0] as HTMLElement)
    await waitFor(() => expect(monthBtn).toHaveAttribute('aria-expanded', 'false'))
  })

  it('closes month dropdown when clicking outside', async () => {
    const user = userEvent.setup()
    render(
      <Calendar
        mode="single"
        captionLayout="dropdown"
        startMonth={new Date(2020, 0, 1)}
        endMonth={new Date(2030, 11, 31)}
      />,
    )
    const monthBtn = screen.getByRole('button', { name: /choose the month/i })
    await user.click(monthBtn)
    await waitFor(() => expect(monthBtn).toHaveAttribute('aria-expanded', 'true'))
    await user.click(screen.getByRole('grid'))
    await waitFor(() => expect(monthBtn).toHaveAttribute('aria-expanded', 'false'))
  })
})

describe('DatePicker', () => {
  it('renders trigger button with placeholder when no date selected', () => {
    render(<DatePicker placeholder="Pick a date" />)
    expect(screen.getByRole('button', { name: /pick a date/i })).toBeInTheDocument()
  })

  it('shows CalendarIcon in trigger', () => {
    const { container } = render(<DatePicker placeholder="Pick a date" />)
    // lucide renders svg
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('opens popover on trigger click', async () => {
    const user = userEvent.setup()
    render(<DatePicker placeholder="Pick a date" />)
    await user.click(screen.getByRole('button', { name: /pick a date/i }))
    await waitFor(() => expect(screen.getByRole('grid')).toBeInTheDocument())
  })

  it('shows month and year dropdown buttons by default', async () => {
    const user = userEvent.setup()
    render(<DatePicker placeholder="Pick a date" />)
    await user.click(screen.getByRole('button', { name: /pick a date/i }))
    await waitFor(() => screen.getByRole('grid'))
    // Custom Dropdown renders two buttons with aria-label from react-day-picker
    const dropdownBtns = screen
      .getAllByRole('button')
      .filter((b) => b.getAttribute('aria-label')?.match(/month|year/i))
    expect(dropdownBtns.length).toBeGreaterThanOrEqual(2)
  })

  it('opens month dropdown and lists month options', async () => {
    const user = userEvent.setup()
    render(<DatePicker placeholder="Pick a date" />)
    await user.click(screen.getByRole('button', { name: /pick a date/i }))
    await waitFor(() => screen.getByRole('grid'))
    const monthBtn = screen
      .getAllByRole('button')
      .find((b) => b.getAttribute('aria-label')?.match(/month/i))
    expect(monthBtn).toBeDefined()
  })

  it('calls onValueChange with selected date', async () => {
    const user = userEvent.setup()
    let selected: Date | undefined
    render(
      <DatePicker
        placeholder="Pick a date"
        onValueChange={(d) => {
          selected = d
        }}
      />,
    )
    await user.click(screen.getByRole('button', { name: /pick a date/i }))
    await waitFor(() => screen.getByRole('grid'))
    // click first enabled day button
    const dayButtons = screen.getAllByRole('gridcell')
    const firstEnabled = dayButtons.find(
      (c) => !c.querySelector('[disabled]') && c.querySelector('button:not([disabled])'),
    )
    if (firstEnabled) {
      const btn = firstEnabled.querySelector('button:not([disabled])')
      if (btn) {
        await user.click(btn as HTMLElement)
        await waitFor(() => expect(selected).toBeInstanceOf(Date))
      }
    }
  })

  it('displays formatted date after selection when value is controlled', () => {
    const date = new Date(2025, 0, 15) // Jan 15 2025
    render(<DatePicker value={date} placeholder="Pick a date" />)
    expect(screen.getByText(/jan(uary)? 15(,)? 2025/i)).toBeInTheDocument()
  })

  it('renders a custom trigger via renderTrigger', () => {
    render(
      <DatePicker
        renderTrigger={({ label, open }) => (
          <button data-testid="custom-trigger" data-open={open}>
            {label}
          </button>
        )}
      />,
    )
    const trigger = screen.getByTestId('custom-trigger')
    expect(trigger).toHaveTextContent('Pick a date')
    expect(trigger).toHaveAttribute('data-open', 'false')
  })

  it('custom trigger opens the calendar popover', async () => {
    const user = userEvent.setup()
    render(<DatePicker renderTrigger={({ label }) => <button>{label}</button>} />)
    await user.click(screen.getByRole('button', { name: 'Pick a date' }))
    expect(screen.getByRole('grid')).toBeInTheDocument()
  })

  it('forwards calendarClassNames to the DayPicker grid', async () => {
    const user = userEvent.setup()
    render(<DatePicker calendarClassNames={{ month_grid: 'custom-grid-cls' }} />)
    await user.click(screen.getByRole('button'))
    expect(document.querySelector('.custom-grid-cls')).toBeInTheDocument()
  })

  it('forwards calendarComponents merged over the defaults', async () => {
    const user = userEvent.setup()
    render(
      <DatePicker
        calendarComponents={{
          DayButton: (props) => <button {...props} data-testid="custom-day" />,
        }}
      />,
    )
    await user.click(screen.getByRole('button'))
    expect(screen.getAllByTestId('custom-day').length).toBeGreaterThan(0)
  })

  it('sets type="button" on the default trigger button', () => {
    render(<DatePicker placeholder="Pick a date" />)
    expect(screen.getByRole('button', { name: /pick a date/i })).toHaveAttribute('type', 'button')
  })

  it('forwards id prop to the default trigger button', () => {
    render(<DatePicker id="start-date" placeholder="Pick a date" />)
    expect(screen.getByRole('button', { name: /pick a date/i })).toHaveAttribute('id', 'start-date')
  })
})

describe('DateRangePicker', () => {
  it('renders trigger with placeholder', () => {
    render(<DateRangePicker placeholder="Pick a range" />)
    expect(screen.getByRole('button', { name: /pick a range/i })).toBeInTheDocument()
  })

  it('opens popover on trigger click', async () => {
    const user = userEvent.setup()
    render(<DateRangePicker placeholder="Pick a range" />)
    await user.click(screen.getByRole('button', { name: /pick a range/i }))
    // numberOfMonths={2} renders two grids
    await waitFor(() => expect(screen.getAllByRole('grid').length).toBeGreaterThan(0))
  })

  it('displays formatted range when value is controlled', () => {
    const from = new Date(2025, 0, 10)
    const to = new Date(2025, 0, 20)
    render(<DateRangePicker value={{ from, to }} placeholder="Pick a range" />)
    expect(screen.getByText(/jan(uary)? 10/i)).toBeInTheDocument()
    expect(screen.getByText(/jan(uary)? 20/i)).toBeInTheDocument()
  })

  it('displays formatted start date when only from is set', () => {
    const from = new Date(2025, 2, 5) // March 5, 2025
    render(<DateRangePicker value={{ from }} placeholder="Pick a range" />)
    expect(screen.getByRole('button', { name: /march 5/i })).toBeInTheDocument()
  })

  it('renders a custom trigger via renderTrigger', () => {
    render(
      <DateRangePicker
        placeholder="Pick a date range"
        renderTrigger={({ label, open }) => (
          <button data-testid="custom-range-trigger" data-open={open}>
            {label}
          </button>
        )}
      />,
    )
    const trigger = screen.getByTestId('custom-range-trigger')
    expect(trigger).toHaveTextContent('Pick a date range')
    expect(trigger).toHaveAttribute('data-open', 'false')
  })

  it('custom trigger opens the calendar popover', async () => {
    const user = userEvent.setup()
    render(
      <DateRangePicker
        placeholder="Pick a date range"
        renderTrigger={({ label }) => <button>{label}</button>}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'Pick a date range' }))
    expect(screen.getAllByRole('grid').length).toBeGreaterThan(0)
  })

  it('sets type="button" on the default trigger button', () => {
    render(<DateRangePicker placeholder="Pick a range" />)
    expect(screen.getByRole('button', { name: /pick a range/i })).toHaveAttribute('type', 'button')
  })
})

describe('Calendar AA colours (#649)', () => {
  it('colours an unselected today with accent-text and leaves a selected one to the fill', () => {
    const { container } = render(<Calendar />)
    expect(container.querySelector('[data-today]')).toHaveClass(
      '[&:not([aria-selected])]:text-accent-text',
    )
  })

  it('draws outside days in the opaque muted token, not with opacity', () => {
    const { container } = render(<Calendar month={new Date(2026, 6, 1)} />)
    const outside = container.querySelector('[data-outside]')
    expect(outside).toHaveClass('[&:not([aria-selected])]:text-muted-foreground')
    expect(outside?.className).not.toContain('opacity-25')
  })

  it('draws the trigger icons in accent-text', () => {
    const { container } = render(
      <>
        <DatePicker />
        <DateRangePicker />
      </>,
    )
    const icons = container.querySelectorAll('svg')
    expect(icons).toHaveLength(2)
    icons.forEach((icon) => expect(icon).toHaveClass('text-accent-text'))
  })
})

describe('calendar popup name', () => {
  it.each([
    ['DatePicker', <DatePicker key="d" placeholder="No end date" />, 'Choose a date'],
    [
      'DateRangePicker',
      <DateRangePicker key="r" placeholder="Trip dates" />,
      'Choose a date range',
    ],
  ])('%s names its dialog whatever the placeholder says', async (_, picker, name) => {
    const user = userEvent.setup()
    render(picker)
    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('dialog', { name })).toBeInTheDocument()
  })
})

describe('opening month', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const trigger = (): HTMLElement => screen.getByRole('button', { expanded: false })
  const shown = (): string[] =>
    screen.getAllByRole('grid').map((grid) => grid.getAttribute('aria-label')!)
  const MARCH_2020 = new Date(2020, 2, 17)

  it('opens on the selected value', async () => {
    const user = userEvent.setup()
    render(<DatePicker value={MARCH_2020} />)
    await user.click(trigger())
    expect(shown()).toEqual(['March 2020'])
  })

  it("opens on today's month without a value or defaultMonth", async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 6, 10))
    const user = userEvent.setup()
    render(<DatePicker />)
    await user.click(trigger())
    expect(shown()).toEqual(['July 2026'])
  })

  it('lets defaultMonth win over value', async () => {
    const user = userEvent.setup()
    render(<DatePicker value={MARCH_2020} defaultMonth={new Date(2031, 0)} />)
    await user.click(trigger())
    expect(shown()).toEqual(['January 2031'])
  })

  it('follows a changed value on the next opening', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<DatePicker value={MARCH_2020} />)
    await user.click(trigger())
    await user.keyboard('{Escape}')
    rerender(<DatePicker value={new Date(2022, 10, 5)} />)
    await user.click(trigger())
    expect(shown()).toEqual(['November 2022'])
  })

  it('clamps a month outside fromYear..toYear to the nearest end', async () => {
    const user = userEvent.setup()
    render(<DatePicker defaultMonth={new Date(1990, 5)} fromYear={2000} toYear={2040} />)
    await user.click(trigger())
    expect(shown()).toEqual(['January 2000'])
  })

  it('opens a range on value.from', async () => {
    const user = userEvent.setup()
    render(<DateRangePicker value={{ from: MARCH_2020, to: new Date(2020, 4, 2) }} />)
    await user.click(trigger())
    expect(shown()).toEqual(['March 2020', 'April 2020'])
  })

  it('lets a range defaultMonth win over value.from', async () => {
    const user = userEvent.setup()
    render(<DateRangePicker value={{ from: MARCH_2020 }} defaultMonth={new Date(2024, 7)} />)
    await user.click(trigger())
    expect(shown()).toEqual(['August 2024', 'September 2024'])
  })

  it('keeps a range ending at endMonth inside the limit', async () => {
    const user = userEvent.setup()
    render(<DateRangePicker value={{ from: new Date(2030, 11, 4) }} toYear={2030} />)
    await user.click(trigger())
    expect(shown()).toEqual(['November 2030', 'December 2030'])
  })
})

describe('open calendar button names (#677)', () => {
  it('puts the visible day number, as drawn, in each day name', () => {
    render(
      <Calendar mode="single" selected={new Date(2025, 0, 21)} defaultMonth={new Date(2025, 0)} />,
    )
    expect(
      screen.getByRole('button', { name: 'Tuesday, January 21, 2025, selected' }),
    ).toHaveTextContent('21')
    expect(screen.getByRole('button', { name: 'Wednesday, January 1, 2025' })).toBeInTheDocument()
  })

  it('starts the month and year button names with what they show', () => {
    render(
      <Calendar
        captionLayout="dropdown"
        defaultMonth={new Date(2025, 0)}
        startMonth={new Date(2020, 0)}
        endMonth={new Date(2030, 11)}
      />,
    )
    expect(screen.getByRole('button', { name: 'January, Choose the Month' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2025, Choose the Year' })).toBeInTheDocument()
  })

  it('lets a caller replace the labels', () => {
    render(
      <Calendar
        mode="single"
        defaultMonth={new Date(2025, 0)}
        labels={{ labelDayButton: () => 'custom day' }}
      />,
    )
    expect(screen.getAllByRole('button', { name: 'custom day' }).length).toBeGreaterThan(27)
  })

  it.each([
    [fr, 'mercredi 21 janvier 2026, sélectionné'],
    [enUS, 'Wednesday, January 21, 2026, selected'],
  ])("keeps a locale's own words", (locale, name) => {
    const day = new Date(2026, 0, 21)
    render(<Calendar mode="single" locale={locale} selected={day} defaultMonth={day} />)
    expect(screen.getByRole('button', { name })).toBeInTheDocument()
  })
})
