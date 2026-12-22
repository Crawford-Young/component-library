import type { Meta, StoryObj } from '@storybook/react'
import { CalendarPlus, Inbox } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyPanel } from '@/components/ui/empty-state'

const meta: Meta<typeof EmptyPanel> = {
  title: 'Layout/EmptyPanel',
  component: EmptyPanel,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof EmptyPanel>

export const Panel: Story = {
  render: () => (
    <EmptyPanel
      icon={<CalendarPlus />}
      message="No sessions this week"
      description="Sessions you plan show up here."
      action={<Button>Plan a session</Button>}
    />
  ),
}

export const Compact: Story = {
  render: () => (
    <EmptyPanel
      size="compact"
      className="max-w-xs"
      icon={<Inbox />}
      message="Nothing to review"
      action={
        <Button size="sm" variant="outline">
          Refresh
        </Button>
      }
    />
  ),
}
