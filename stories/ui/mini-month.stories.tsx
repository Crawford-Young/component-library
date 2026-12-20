import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { MiniMonth } from '@/components/ui/mini-month'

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
