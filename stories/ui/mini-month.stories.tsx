import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/button'
import { MiniMonth, type MiniMonthSize } from '@/components/ui/mini-month'
import { MiniMonthSelectHeader } from '@/components/ui/mini-month-select-header'

const meta: Meta<typeof MiniMonth> = {
  title: 'Inputs/MiniMonth',
  component: MiniMonth,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

function InteractiveDemo(): React.JSX.Element {
  const [value, setValue] = React.useState(new Date(2026, 11, 6))
  const end = new Date(value.getFullYear(), value.getMonth(), value.getDate() + 6)
  return (
    <div className="flex flex-col gap-3">
      <MiniMonth
        value={value}
        onValueChange={setValue}
        weekStartsOn={1}
        highlightRange={{ start: value, end }}
        markedDates={[new Date(2026, 11, 9), new Date(2026, 11, 18)]}
      />
      <p className="text-sm text-muted-foreground">Selected: {value.toDateString()}</p>
    </div>
  )
}

export default meta
type Story = StoryObj<typeof MiniMonth>

export const Default: Story = {
  args: {
    value: new Date(2026, 11, 6),
    onValueChange: () => {},
    highlightRange: { start: new Date(2026, 11, 6), end: new Date(2026, 11, 12) },
    markedDates: [new Date(2026, 11, 8), new Date(2026, 11, 15), new Date(2026, 11, 24)],
  },
}

export const Interactive: Story = {
  render: () => <InteractiveDemo />,
}

interface SelectHeaderDemoProps {
  readonly size: MiniMonthSize
}

function SelectHeaderDemo({ size }: SelectHeaderDemoProps): React.JSX.Element {
  const [value, setValue] = React.useState(new Date(2026, 11, 6))
  return (
    <div className="flex flex-col gap-3">
      <MiniMonth
        value={value}
        onValueChange={setValue}
        size={size}
        renderHeader={(ctx) => <MiniMonthSelectHeader {...ctx} />}
      />
      <p className="text-sm text-muted-foreground">Selected: {value.toDateString()}</p>
    </div>
  )
}

/** `renderHeader` with the `MiniMonthSelectHeader` preset: a select or arrow only changes the displayed month. */
export const SelectHeader: Story = {
  render: () => <SelectHeaderDemo size="default" />,
}

/** `size="touch"`: 44px arrows, selects, weekday and day cells (308px wide). Home/End/PageUp/PageDown also move focus. */
export const Touch: Story = {
  render: () => <SelectHeaderDemo size="touch" />,
}

/** A header built from the context alone: the slot is free to show anything. */
export const CustomHeader: Story = {
  render: () => (
    <MiniMonth
      value={new Date(2026, 11, 6)}
      onValueChange={() => {}}
      renderHeader={(ctx) => (
        <div className="mb-2 flex items-center justify-between text-sm">
          <Button type="button" variant="ghost" size="xs" onClick={ctx.showPreviousMonth}>
            Earlier
          </Button>
          <span aria-hidden="true">{ctx.label}</span>
          <Button type="button" variant="ghost" size="xs" onClick={ctx.showNextMonth}>
            Later
          </Button>
        </div>
      )}
    />
  ),
}
