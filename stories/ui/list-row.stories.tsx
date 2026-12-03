import type { Meta, StoryObj } from '@storybook/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ListRow } from '@/components/ui/list-row'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { StatusDot, type StatusDotState } from '@/components/ui/status-dot'

interface Agent {
  readonly name: string
  readonly state: StatusDotState
  readonly stateLabel: string
  readonly meta: string
}

const agents: readonly Agent[] = [
  { name: 'refactor-auth', state: 'needs-you', stateLabel: 'Needs you', meta: '3m' },
  { name: 'docs-sweep', state: 'needs-you', stateLabel: 'Needs you', meta: '12m' },
  { name: 'e2e-flake-hunt', state: 'working', stateLabel: 'Working', meta: '1h 4m' },
]

const needsYou = agents.filter((a) => a.state === 'needs-you')

const meta: Meta<typeof ListRow> = {
  title: 'Display/ListRow',
  component: ListRow,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'One row of a compact list: `leading` status, label (children), trailing `meta` and a trailing `action`. With `asChild` the child `<button>`/`<a>` becomes the main hit area (focusable, focus-visible ring); `action` renders as its sibling, so interactive elements never nest. Wrap rows in `ul`/`li` for list semantics.',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof ListRow>

export const Default: Story = {
  render: () => (
    <ul aria-label="Agents" className="w-72">
      {agents.map((a) => (
        <li key={a.name}>
          <ListRow leading={<StatusDot state={a.state} label={a.stateLabel} />} meta={a.meta}>
            {a.name}
          </ListRow>
        </li>
      ))}
    </ul>
  ),
}

export const Interactive: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Each row is a `<button>` (via `asChild`) with an `xs` `Button` action beside it. Tab reaches the row, then its action.',
      },
    },
  },
  render: () => (
    <ul aria-label="Agents" className="w-80">
      {agents.map((a) => (
        <li key={a.name}>
          <ListRow
            asChild
            leading={<StatusDot state={a.state} label={a.stateLabel} />}
            meta={a.meta}
            action={
              <Button size="xs" variant="outline">
                Open
              </Button>
            }
          >
            <button type="button">{a.name}</button>
          </ListRow>
        </li>
      ))}
    </ul>
  ),
}

interface ChipPopoverListProps {
  readonly defaultOpen?: boolean
}

function ChipPopoverList({ defaultOpen = false }: ChipPopoverListProps) {
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <Badge asChild variant="warning">
          <button type="button">{needsYou.length} need you</button>
        </Badge>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-1" aria-label="Agents needing you">
        <ul aria-label="Agents needing you">
          {needsYou.map((a) => (
            <li key={a.name}>
              <ListRow
                asChild
                leading={<StatusDot state={a.state} />}
                meta={`waiting ${a.meta}`}
                action={<Button size="xs">Approve</Button>}
              >
                <button type="button">{a.name}</button>
              </ListRow>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

const chipDocs =
  'Header chip with a popover list (strate#69): a `warning` `Badge` rendered on a `<button>` via `asChild` is the `PopoverTrigger`; the popover lists `ListRow`s with a decorative `StatusDot` leading, waiting time as meta and an `xs` `Button` action.'

export const ChipPopoverListClosed: Story = {
  parameters: { docs: { description: { story: chipDocs } } },
  render: () => <ChipPopoverList />,
}

export const ChipPopoverListOpen: Story = {
  parameters: {
    layout: 'padded',
    docs: { description: { story: `${chipDocs} Rendered open.` } },
  },
  render: () => (
    <div className="h-64">
      <ChipPopoverList defaultOpen />
    </div>
  ),
}
