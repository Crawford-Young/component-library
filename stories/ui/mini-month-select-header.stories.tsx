import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/button'
import { MiniMonth, type MiniMonthSize } from '@/components/ui/mini-month'
import { MiniMonthSelectHeader } from '@/components/ui/mini-month-select-header'

const meta: Meta<typeof MiniMonthSelectHeader> = {
  title: 'Inputs/MiniMonthSelectHeader',
  component: MiniMonthSelectHeader,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

export default meta
type Story = StoryObj<typeof MiniMonthSelectHeader>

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
