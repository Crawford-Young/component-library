import type { Meta, StoryObj } from '@storybook/react'
import { Check, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'

const meta: Meta<typeof Button> = {
  title: 'Inputs/Button',
  component: Button,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'],
    },
    size: { control: 'select', options: ['default', 'xs', 'sm', 'lg', 'icon', 'touch'] },
    disabled: { control: 'boolean' },
  },
}

export default meta
type Story = StoryObj<typeof Button>

export const Default: Story = { args: { children: 'Button' } }
export const Destructive: Story = { args: { children: 'Delete', variant: 'destructive' } }
export const Outline: Story = { args: { children: 'Cancel', variant: 'outline' } }
export const Secondary: Story = { args: { children: 'Secondary', variant: 'secondary' } }
export const Ghost: Story = { args: { children: 'Ghost', variant: 'ghost' } }
export const Link: Story = { args: { children: 'Link', variant: 'link' } }
export const Small: Story = { args: { children: 'Small', size: 'sm' } }

export const ExtraSmall: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`size="xs"` is for in-row actions (e.g. the trailing `action` of a `ListRow`): 28px tall, `text-xs`, 14px icons. 28px is below the 44px touch-target guideline but above the WCAG 2.5.8 (AA) 24px minimum — use it inside dense rows, not as a standalone primary control.',
      },
    },
  },
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="xs">Approve</Button>
      <Button size="xs" variant="outline">
        <Check aria-hidden="true" />
        Done
      </Button>
      <Button size="xs" variant="secondary">
        Open
      </Button>
      <Button size="xs" variant="ghost">
        Dismiss
      </Button>
    </div>
  ),
}
export const CoarsePointer: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'On a coarse (touch) pointer, `default`, `sm`, `xs` and `icon` buttons reach a 44px minimum target (`min-h-11 min-w-11`); fine pointers render at 40 / 32 / 28px as before. `lg` (44px) and `touch` (96px) are unchanged. Emulate a touch device to see it.',
      },
    },
  },
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Button>Default</Button>
      <Button size="sm">Small</Button>
      <Button size="xs">Extra small</Button>
      <Button size="icon" aria-label="Settings">
        <Check aria-hidden="true" />
      </Button>
    </div>
  ),
}
export const Large: Story = { args: { children: 'Large', size: 'lg' } }
export const Disabled: Story = { args: { children: 'Disabled', disabled: true } }

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {(['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const).map((v) => (
        <Button key={v} variant={v}>
          {v}
        </Button>
      ))}
    </div>
  ),
}

export const Touch: Story = {
  render: () => (
    <Button size="touch">
      <Settings aria-hidden="true" />
      Settings
    </Button>
  ),
}

export const TouchVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {(['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const).map((v) => (
        <Button key={v} variant={v} size="touch">
          <Settings aria-hidden="true" />
          {v}
        </Button>
      ))}
      <Button size="touch" aria-label="Settings">
        <Settings aria-hidden="true" />
      </Button>
    </div>
  ),
}
