import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Clock } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { TimeInput } from '@/components/ui/time-input'

const meta: Meta<typeof TimeInput> = {
  title: 'UI/TimeInput',
  component: TimeInput,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof TimeInput>

function format12h(time: string): string {
  const [hStr = '0', mStr = '0'] = time.split(':')
  const h = parseInt(hStr, 10)
  const m = parseInt(mStr, 10)
  const ampm = h < 12 ? 'AM' : 'PM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${ampm}`
}

function TimeInputDemo({
  initial,
  use24h,
  size,
}: {
  initial: string
  use24h?: boolean
  size?: 'sm' | 'md' | 'compact'
}) {
  const [value, setValue] = React.useState(initial)
  return (
    <div className="flex flex-col gap-2">
      <TimeInput
        value={value}
        onChange={setValue}
        label="Time"
        id="demo-time"
        use24h={use24h}
        size={size}
      />
      <p className="text-xs text-muted-foreground">
        {use24h ? `12h: ${format12h(value)}` : `24h: ${value}`}
      </p>
    </div>
  )
}

export const Default: Story = {
  render: () => <TimeInputDemo initial="09:00" />,
}

export const Noon: Story = {
  render: () => <TimeInputDemo initial="12:00" />,
}

export const Midnight: Story = {
  render: () => <TimeInputDemo initial="00:00" />,
}

export const LateNight: Story = {
  render: () => <TimeInputDemo initial="23:45" />,
}

export const TwentyFourHour: Story = {
  name: '24h Time',
  render: () => <TimeInputDemo initial="14:30" use24h />,
}

export const TwentyFourHourMidnight: Story = {
  name: '24h Midnight',
  render: () => <TimeInputDemo initial="00:00" use24h />,
}

export const TwentyFourHourLateNight: Story = {
  name: '24h Late Night',
  render: () => <TimeInputDemo initial="23:45" use24h />,
}

export const FormSize: Story = {
  name: 'Form size (md)',
  render: () => <TimeInputDemo initial="09:00" size="md" />,
}

export const Disabled: Story = {
  args: {
    value: '14:30',
    onChange: () => {},
    disabled: true,
    label: 'Time',
  },
}

/**
 * `size="compact"` for a phone column where `sm` and `md` don't fit on one row (#249): the steppers and number
 * fields are narrower and AM/PM tighter, about 40px less than `sm`. Every button stays at least
 * 24px wide; on coarse (touch) pointers they are 44px tall (a 44px width would not fit a phone).
 * Shown here in a 390px-wide phone layout (16px page gutters, a `Card`, an inset section and a 40px icon rail leave 234px). Set `size`
 * in Controls to compare.
 */
export const Compact: Story = {
  name: 'Compact (phone width)',
  args: { size: 'compact' },
  parameters: { layout: 'fullscreen', viewport: { defaultViewport: 'mobile1' } },
  render: (args) => <PhoneColumn size={args.size} />,
}

function PhoneColumn({ size }: { size: 'sm' | 'md' | 'compact' | undefined }) {
  const [start, setStart] = React.useState('09:00')
  return (
    <div data-testid="phone-column" className="w-[390px] px-4">
      <Card>
        <CardContent className="pt-6">
          <div className="rounded border border-border p-4">
            <div className="flex gap-4">
              <Clock aria-hidden="true" className="mt-9 size-6 shrink-0 text-muted-foreground" />
              <div data-testid="phone-card-body" className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Label htmlFor="phone-start">Start time</Label>
                <TimeInput
                  id="phone-start"
                  label="Start time"
                  value={start}
                  onChange={setStart}
                  size={size}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
