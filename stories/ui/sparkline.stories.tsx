import type { Meta, StoryObj } from '@storybook/react'
import { Sparkline } from '@/components/ui/sparkline'

const meta: Meta<typeof Sparkline> = {
  title: 'Display/Sparkline',
  component: Sparkline,
  tags: ['autodocs'],
  args: {
    label: 'Views, last 7 days: up from 120 to 310',
    values: [120, 180, 150, 210, 190, 260, 310],
  },
}

export default meta
type Story = StoryObj<typeof Sparkline>

export const Default: Story = {}

const SHAPES: ReadonlyArray<{
  readonly name: string
  readonly values: ReadonlyArray<number | null>
}> = [
  { name: 'Gap, not zero', values: [4, 6, null, null, 5, 8, 7] },
  { name: 'Lone value between gaps', values: [4, 6, 5, null, 9, null, 7, 8] },
  { name: 'Lone values at both ends', values: [3, null, 5, 6, null, 9] },
  { name: 'Flat', values: [5, 5, 5, 5] },
  { name: 'Single value', values: [5] },
  { name: 'Real zeros', values: [0, 0, 4, 0, 6, 0] },
  { name: 'No values', values: [null, null, null] },
]

/** Every shape at the default size, and stretched: strokes and dots keep their size. */
export const Shapes: Story = {
  render: () => (
    <ul className="max-w-2xl space-y-3 text-sm text-foreground">
      {SHAPES.map(({ name, values }) => (
        <li key={name} className="grid grid-cols-[10rem_6rem_1fr] items-center gap-4">
          {name}
          <Sparkline label={name} values={values} />
          <Sparkline label={`${name}, stretched`} values={values} className="h-8 w-full" />
        </li>
      ))}
    </ul>
  ),
}

/** One colour per platform, kept across rows. */
export const InATableRow: Story = {
  render: () => (
    <table className="text-sm text-foreground">
      <thead>
        <tr>
          <th scope="col" className="pr-6 text-left">
            Platform
          </th>
          <th scope="col" className="pr-6 text-right">
            Views
          </th>
          <th scope="col" className="text-left">
            Last 7 days
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td className="pr-6">Twitch</td>
          <td className="pr-6 text-right tabular-nums">310</td>
          <td>
            <Sparkline
              label="Twitch views, last 7 days: up from 120 to 310"
              values={[120, 180, 150, 210, 190, 260, 310]}
            />
          </td>
        </tr>
        <tr>
          <td className="pr-6">YouTube</td>
          <td className="pr-6 text-right tabular-nums">84</td>
          <td>
            <Sparkline
              label="YouTube views, last 7 days: down from 140 to 84, one day missing"
              values={[140, 131, null, 118, 96, 90, 84]}
              color={2}
            />
          </td>
        </tr>
      </tbody>
    </table>
  ),
}

/** `color="current"` draws in the text colour: a text class, or a `style` with any CSS colour. */
export const CurrentColor: Story = {
  render: () => (
    <ul className="space-y-3 text-sm text-foreground">
      <li className="flex items-center gap-4">
        <span className="w-32">Text class</span>
        <Sparkline
          label="Followers, last 7 days, one day missing"
          values={[12, 15, null, 14, null, 19, 22]}
          color="current"
          className="text-success-text"
        />
      </li>
      <li className="flex items-center gap-4">
        <span className="w-32">CSS colour</span>
        <Sparkline
          label="Twitch views, last 7 days"
          values={[120, 180, 150, 210, 190, 260, 310]}
          color="current"
          style={{ color: 'rgb(var(--chart-5))' }}
        />
      </li>
    </ul>
  ),
}
