import type { Meta, StoryObj } from '@storybook/react'
import { Calendar, DatePicker, DateRangePicker } from '@/components/ui/date-picker'

const meta: Meta<typeof DatePicker> = {
  title: 'Inputs/DatePicker',
  component: DatePicker,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

export default meta
type Story = StoryObj<typeof DatePicker>

export const Default: Story = {
  render: () => <DatePicker placeholder="Pick a date" />,
}

export const WithDropdownNavigation: Story = {
  render: () => (
    <DatePicker placeholder="Pick a date" captionLayout="dropdown" fromYear={2000} toYear={2040} />
  ),
}

/** No value yet: the calendar opens on `defaultMonth` instead of today's month. */
export const DefaultMonth: Story = {
  render: () => <DatePicker placeholder="Pick a date" defaultMonth={new Date(2027, 0)} />,
}

export const Range: Story = {
  render: () => <DateRangePicker placeholder="Pick a range" />,
}

export const CustomTrigger: Story = {
  render: () => (
    <DatePicker
      placeholder="Pick a date"
      renderTrigger={({ label, open }) => (
        <button
          className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium transition-colors hover:bg-item-hover ${
            open ? 'ring-2 ring-ring' : ''
          }`}
        >
          {label}
        </button>
      )}
    />
  ),
}

/** The `Calendar` on its own, with one day selected. */
export const CalendarSelected: Story = {
  render: () => (
    <Calendar
      mode="single"
      captionLayout="dropdown"
      startMonth={new Date(2024, 0)}
      endMonth={new Date(2028, 11)}
      defaultMonth={new Date(2026, 5)}
      selected={new Date(2026, 5, 17)}
    />
  ),
}

export const CalendarSelectedRange: Story = {
  render: () => (
    <Calendar
      mode="range"
      defaultMonth={new Date(2026, 5)}
      selected={{ from: new Date(2026, 5, 9), to: new Date(2026, 5, 12) }}
    />
  ),
}
