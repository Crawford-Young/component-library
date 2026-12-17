import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StickyActionBar } from '@/components/ui/sticky-action-bar'

const FIELD_COUNT = 24
// Bar height (about 3.8rem) plus the bottom inset: keeps a focused field clear of the bar.
const WINDOW_SCROLL_PADDING =
  'html { scroll-padding-bottom: calc(4rem + env(safe-area-inset-bottom)); }'

const meta: Meta<typeof StickyActionBar> = {
  title: 'Layout/StickyActionBar',
  component: StickyActionBar,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
}
export default meta

type Story = StoryObj<typeof StickyActionBar>

export const LongForm: Story = {
  render: () => (
    <form
      aria-label="Profile"
      className="mx-auto flex max-w-md flex-col"
      onSubmit={(e) => e.preventDefault()}
    >
      <style>{WINDOW_SCROLL_PADDING}</style>
      <div className="flex flex-col gap-4 p-4">
        {Array.from({ length: FIELD_COUNT }, (_, i) => (
          <div key={i} className="flex flex-col gap-1">
            <Label htmlFor={`field-${i}`}>Field {i + 1}</Label>
            <Input id={`field-${i}`} />
          </div>
        ))}
      </div>
      <StickyActionBar>
        <Button type="button" variant="outline">
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </StickyActionBar>
    </form>
  ),
}

export const InnerScroll: Story = {
  render: () => (
    <div
      data-testid="scroller"
      className="mx-auto h-96 max-w-md scroll-pb-[calc(4rem+env(safe-area-inset-bottom))] overflow-auto border border-border"
      aria-label="Scrolling form"
      role="region"
    >
      <div className="flex flex-col gap-4 p-4">
        {Array.from({ length: FIELD_COUNT }, (_, i) => (
          <div key={i} className="flex flex-col gap-1">
            <Label htmlFor={`inner-field-${i}`}>Field {i + 1}</Label>
            <Input id={`inner-field-${i}`} />
          </div>
        ))}
      </div>
      <StickyActionBar>
        <Button type="button" variant="outline">
          Cancel
        </Button>
        <Button type="button">Save</Button>
      </StickyActionBar>
    </div>
  ),
}
