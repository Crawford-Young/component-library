import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/button'
import { Toaster, toast } from '@/components/ui/toast'

const meta: Meta<typeof Toaster> = {
  title: 'Overlays/Toast',
  component: Toaster,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  decorators: [
    (Story) => (
      <>
        <Story />
        <Toaster />
      </>
    ),
  ],
}

export default meta
type Story = StoryObj<typeof Toaster>

export const Default: Story = {
  render: () => <Button onClick={() => toast('Event has been created.')}>Show toast</Button>,
}

export const WithActions: Story = {
  render: () => (
    <Button
      onClick={() =>
        toast('Event deleted.', {
          description: 'Morning run, Tuesday 7:00 AM.',
          action: { label: 'Undo', onClick: () => undefined },
          cancel: { label: 'Dismiss', onClick: () => undefined },
          closeButton: true,
          duration: Infinity,
        })
      }
    >
      Show toast
    </Button>
  ),
}

export const RichColors: Story = {
  render: () => (
    <Button
      onClick={() =>
        toast.success('Event saved.', {
          description: 'Morning run, Tuesday 7:00 AM.',
          richColors: true,
          duration: Infinity,
        })
      }
    >
      Show toast
    </Button>
  ),
}
