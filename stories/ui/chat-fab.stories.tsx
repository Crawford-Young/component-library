import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/button'
import { ChatFab } from '@/components/ui/chat-fab'

const meta: Meta<typeof ChatFab> = {
  title: 'Overlays/ChatFab',
  component: ChatFab,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
  args: { onClick: () => {} },
}
export default meta
type Story = StoryObj<typeof ChatFab>

export const Default: Story = {
  render: (args) => (
    <div className="h-[300px] bg-background p-8">
      <p className="text-sm text-muted-foreground">Default placement: 1.5rem from the corner.</p>
      <ChatFab {...args} />
    </div>
  ),
}

/** Height of the sticky bar in the story below, passed to the FAB as `bottomOffset`. */
const BAR_HEIGHT_PX = 64

/**
 * A fixed bottom action bar (Save / Start on a phone). `bottomOffset` lifts the FAB by the bar's
 * height so it sits above the bar instead of over its actions.
 */
export const ClearOfStickyBar: Story = {
  render: (args) => (
    <div className="h-[600px] bg-background p-8">
      <p className="text-sm text-muted-foreground">Main content area</p>
      <div
        data-testid="sticky-bar"
        className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-end gap-2 border-t border-border bg-surface px-4"
        style={{ height: BAR_HEIGHT_PX }}
      >
        <Button variant="outline">Cancel</Button>
        <Button>Save check-in</Button>
      </div>
      <ChatFab {...args} bottomOffset={BAR_HEIGHT_PX} />
    </div>
  ),
}

/**
 * Over a `BottomNav` (`md:hidden`) the lift is only needed below `md`: `className="md:bottom-6"`
 * puts the FAB back in the corner from `md` up.
 */
export const LiftedBelowMd: Story = {
  render: (args) => (
    <div className="h-[600px] bg-background p-8">
      <p className="text-sm text-muted-foreground">Main content area</p>
      <div
        data-testid="sticky-bar"
        className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-end border-t border-border bg-surface px-4 md:hidden"
        style={{ height: BAR_HEIGHT_PX }}
      >
        <Button>Save check-in</Button>
      </div>
      <ChatFab {...args} bottomOffset={BAR_HEIGHT_PX} className="md:bottom-6" />
    </div>
  ),
}
