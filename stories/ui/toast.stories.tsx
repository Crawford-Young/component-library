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
    (Story, { args }) => (
      <>
        <Story />
        <Toaster {...args} />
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

/** Styles passed through `toastOptions` win over the token colours; the rest keep them. */
export const CustomOptions: Story = {
  args: {
    toastOptions: {
      duration: Infinity,
      actionButtonStyle: { background: 'rgb(var(--info))', color: 'rgb(var(--info-foreground))' },
      classNames: { cancelButton: 'bg-accent-subtle! text-accent-subtle-foreground!' },
    },
  },
  render: () => (
    <Button
      onClick={() =>
        toast('Event deleted.', {
          description: 'Morning run, Tuesday 7:00 AM.',
          action: { label: 'Undo', onClick: () => undefined },
          cancel: { label: 'Dismiss', onClick: () => undefined },
        })
      }
    >
      Show toast
    </Button>
  ),
}

/** `toast.custom` draws its own content on the same card colour. */
export const CustomContent: Story = {
  render: () => (
    <Button
      onClick={() =>
        toast.custom(() => <p className="p-4 text-sm">Event saved.</p>, { duration: Infinity })
      }
    >
      Show toast
    </Button>
  ),
}
