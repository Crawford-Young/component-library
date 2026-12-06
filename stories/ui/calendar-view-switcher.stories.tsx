import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { CalendarViewSwitcher, type CalendarViewKind } from '@/components/ui/calendar-view-switcher'

const meta: Meta<typeof CalendarViewSwitcher> = {
  title: 'Inputs/CalendarViewSwitcher',
  component: CalendarViewSwitcher,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

function InteractiveDemo(): React.JSX.Element {
  const [view, setView] = React.useState<CalendarViewKind>('4day')
  return (
    <div className="flex flex-col items-center gap-3">
      <CalendarViewSwitcher value={view} onValueChange={setView} />
      <p className="text-sm text-muted-foreground">View: {view}</p>
    </div>
  )
}

export default meta
type Story = StoryObj<typeof CalendarViewSwitcher>

export const Default: Story = {
  args: { value: 'week', onValueChange: () => {} },
}

export const Interactive: Story = {
  render: () => <InteractiveDemo />,
}

export const Touch: Story = {
  args: { value: 'day', onValueChange: () => {}, size: 'touch', views: ['day', 'week', 'month'] },
}
