import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Badge } from '@/components/ui/badge'

const meta: Meta<typeof Badge> = {
  title: 'Display/Badge',
  component: Badge,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default',
        'secondary',
        'destructive',
        'warning',
        'success',
        'outline',
        'success-subtle',
        'warning-subtle',
        'destructive-subtle',
        'info-subtle',
      ],
    },
  },
}

export default meta
type Story = StoryObj<typeof Badge>

export const Default: Story = { args: { children: 'New' } }
export const Secondary: Story = { args: { children: 'Beta', variant: 'secondary' } }
export const Destructive: Story = { args: { children: 'Error', variant: 'destructive' } }
export const Warning: Story = { args: { children: 'Needs review', variant: 'warning' } }
export const Success: Story = { args: { children: 'Checks passed', variant: 'success' } }
export const Outline: Story = { args: { children: 'Draft', variant: 'outline' } }
export const Squeezed: Story = {
  args: { children: 'Needs review', variant: 'warning' },
  render: (args) => (
    <div className="flex w-16 border border-dashed border-border">
      <Badge {...args} />
    </div>
  ),
}

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {(['default', 'secondary', 'destructive', 'warning', 'success', 'outline'] as const).map(
        (v) => (
          <Badge key={v} variant={v}>
            {v}
          </Badge>
        ),
      )}
    </div>
  ),
}

/**
 * Tinted tones, for status labels that repeat down a list or sit beside a solid button. Their text
 * is AA on the page background; `SUBTLE_BADGE_KNOWN_GAPS` in `tests/unit/tokens.test.ts` lists the
 * themes where `surface-raised` under the tint leaves it below 4.5:1.
 */
export const Subtle: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge variant="success-subtle">Checks passed</Badge>
      <Badge variant="warning-subtle">Needs review</Badge>
      <Badge variant="destructive-subtle">Failed</Badge>
      <Badge variant="info-subtle">Queued</Badge>
    </div>
  ),
}

export const AsChildSpan: Story = {
  render: () => (
    <button type="button" className="rounded border border-border p-2 text-sm">
      Valid inside a button{' '}
      <Badge asChild variant="outline">
        <span>span badge</span>
      </Badge>
    </button>
  ),
}

/** A badge that is itself a link or a button changes colour on hover; a plain label does not. */
export const LinksAndButtons: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {(['default', 'secondary', 'destructive', 'warning', 'success'] as const).map((v) => (
        <React.Fragment key={v}>
          <Badge asChild variant={v}>
            <a href="#badge">{v} link</a>
          </Badge>
          <Badge asChild variant={v}>
            <button type="button">{v} button</button>
          </Badge>
        </React.Fragment>
      ))}
    </div>
  ),
}
