import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StickyActionBar } from '@/components/ui/sticky-action-bar'

const FIELD_COUNT = 24
// The bar's rendered height plus the bottom inset keeps a focused field clear of it. A default
// bar is 65px (12 top + 40 button + 12 bottom + 1 border) = 4.0625rem, so 4.25rem; a bar of
// `size="touch"` buttons is 121px, so 7.75rem. A wrapped row is taller still.
const WINDOW_SCROLL_PADDING =
  'html { scroll-padding-bottom: calc(4.25rem + env(safe-area-inset-bottom)); }'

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

interface InnerScrollFormProps {
  readonly idPrefix: string
  readonly scrollPadding: string
  readonly children: React.ReactNode
}

const InnerScrollForm = ({
  idPrefix,
  scrollPadding,
  children,
}: InnerScrollFormProps): React.JSX.Element => (
  <div
    data-testid="scroller"
    className={`mx-auto h-96 max-w-md overflow-auto border border-border ${scrollPadding}`}
    aria-label="Scrolling form"
    role="region"
  >
    <div className="flex flex-col gap-4 p-4">
      {Array.from({ length: FIELD_COUNT }, (_, i) => (
        <div key={i} className="flex flex-col gap-1">
          <Label htmlFor={`${idPrefix}${i}`}>Field {i + 1}</Label>
          <Input id={`${idPrefix}${i}`} />
        </div>
      ))}
    </div>
    <StickyActionBar>{children}</StickyActionBar>
  </div>
)

export const InnerScroll: Story = {
  render: () => (
    <InnerScrollForm
      idPrefix="inner-field-"
      scrollPadding="scroll-pb-[calc(4.25rem+env(safe-area-inset-bottom))]"
    >
      <Button type="button" variant="outline">
        Cancel
      </Button>
      <Button type="button">Save</Button>
    </InnerScrollForm>
  ),
}

/** `size="touch"` buttons make the bar 121px, so the scroller's padding must be taller too. */
export const InnerScrollTouch: Story = {
  render: () => (
    <InnerScrollForm
      idPrefix="touch-field-"
      scrollPadding="scroll-pb-[calc(7.75rem+env(safe-area-inset-bottom))]"
    >
      <Button type="button" variant="outline" size="touch">
        Cancel
      </Button>
      <Button type="button" size="touch">
        Save
      </Button>
    </InnerScrollForm>
  ),
}

/** Three actions with long labels wrap onto a second row instead of overflowing sideways. */
export const ManyActions: Story = {
  render: () => (
    <InnerScrollForm
      idPrefix="many-field-"
      scrollPadding="scroll-pb-[calc(10.25rem+env(safe-area-inset-bottom))]"
    >
      <Button type="button" variant="outline">
        Discard changes
      </Button>
      <Button type="button" variant="outline">
        Save as draft
      </Button>
      <Button type="button">Save and continue</Button>
    </InnerScrollForm>
  ),
}
