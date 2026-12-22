import type { Meta, StoryObj } from '@storybook/react'
import { Link2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'

const LINK = 'https://example.com/share/8f2c'

const meta: Meta<typeof CopyButton> = {
  title: 'Inputs/CopyButton',
  component: CopyButton,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
  args: { value: LINK },
}

export default meta
type Story = StoryObj<typeof CopyButton>

export const Default: Story = {}

/** Any `Button` variant and size, with its own content. */
export const Variants: Story = {
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      <CopyButton {...args} variant="outline">
        <Link2 aria-hidden="true" className="size-4" />
        Copy link
      </CopyButton>
      <CopyButton {...args} variant="secondary" size="sm">
        Copy command
      </CopyButton>
      <CopyButton {...args} variant="link" size="xs">
        gate-3
      </CopyButton>
    </div>
  ),
}

/** Results show as an icon only; name each button for what it copies. */
export const IconOnly: Story = {
  args: { size: 'icon', variant: 'ghost', 'aria-label': 'Copy the share link' },
}

/**
 * In a scrolling box that is not positioned, and last in a `space-x` row beside its plain-`Button`
 * twin: the button adds nothing to the page's height or to the row.
 */
export const InLayouts: Story = {
  render: (args) => (
    <div className="flex w-80 flex-col gap-3">
      <div role="group" aria-label="Scrolling box" className="h-32 overflow-auto border">
        <div className="h-[1500px]" />
        <CopyButton {...args} />
        <CopyButton {...args} size="icon" />
      </div>
      <div role="group" aria-label="Row" className="flex justify-end space-x-2 border">
        <Button variant="outline">Open</Button>
        <CopyButton {...args} />
      </div>
      <div role="group" aria-label="Plain row" className="flex justify-end space-x-2 border">
        <Button variant="outline">Open</Button>
        <Button>Copy</Button>
      </div>
    </div>
  ),
}
