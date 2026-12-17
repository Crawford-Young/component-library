import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ListRow } from '@/components/ui/list-row'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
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
          'One row of a compact list: `leading` status, label (children), trailing `meta` and a trailing `action`. `ref`, `className` and other props go on the root row element, so a row background spans the action too. Interactive rows: pass a button or link via `asChild`; the default div main is not focusable. With `asChild` the child keeps its own `ref`/`className`/props and becomes the main hit area (focus-visible ring); `action` renders as its sibling, so interactive elements never nest. Selected/current state: `aria-current` on the interactive main (the `asChild` button/link), where screen readers announce it, and a `has-[[aria-current=true]]:` class on the row (see CurrentRow). Wrap rows in `ul`/`li` for list semantics.',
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

const currentRowClasses = 'has-[[aria-current=true]]:bg-surface-raised'

export const CurrentRow: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Selected/current state: `aria-current="true"` on the interactive main (the `asChild` button/link), where screen readers announce it, and a `has-[[aria-current=true]]:` class on the row. Because `className` lands on the root, the background spans the main hit area and the action.',
      },
    },
  },
  render: () => (
    <ul aria-label="Agents" className="w-80">
      {agents.map((a, i) => (
        <li key={a.name}>
          <ListRow
            asChild
            className={currentRowClasses}
            leading={<StatusDot state={a.state} label={a.stateLabel} />}
            meta={a.meta}
            action={
              <Button size="xs" variant="outline">
                Open
              </Button>
            }
          >
            <button type="button" aria-current={i === 0 ? 'true' : undefined}>
              {a.name}
            </button>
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
  const headingId = React.useId()
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <Badge asChild variant="warning">
          <button type="button">{needsYou.length} need you</button>
        </Badge>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-1" aria-labelledby={headingId}>
        <p id={headingId} className="px-2 pb-1 pt-1.5 text-xs font-medium text-muted-foreground">
          Needs you
        </p>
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

export const SettingsRows: Story = {
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        story:
          '`size="settings"` (company-ops#31): 48px minimum row height and a hairline `border-b border-border` divider that the last row drops (the last child of its parent, or the last `li` when rows are wrapped in one). `description` is the help line under the label. The trailing control goes in `action`; name it with `aria-labelledby` pointing at an `id` on the label (Switch, Select), and pass `descriptionId` and point the control\'s `aria-describedby` at it for the help line. A link row is `asChild` over an `<a>`, which gets `aria-describedby` for its description automatically.',
      },
    },
  },
  render: () => (
    <ul aria-label="Settings" className="w-80 max-w-full">
      <li>
        <ListRow
          size="settings"
          description="Remind me before events start"
          descriptionId="settings-notifications-help"
          action={
            <Switch
              aria-labelledby="settings-notifications"
              aria-describedby="settings-notifications-help"
            />
          }
        >
          <span id="settings-notifications">Notifications</span>
        </ListRow>
      </li>
      <li>
        <ListRow
          size="settings"
          action={
            <Select defaultValue="week">
              <SelectTrigger className="w-28" aria-labelledby="settings-start">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Week</SelectItem>
                <SelectItem value="day">Day</SelectItem>
              </SelectContent>
            </Select>
          }
        >
          <span id="settings-start">Default view</span>
        </ListRow>
      </li>
      <li>
        <ListRow size="settings" asChild description="Name, email and password">
          <a href="#account">Account</a>
        </ListRow>
      </li>
      <li>
        <ListRow size="settings" asChild>
          <a href="#about">About</a>
        </ListRow>
      </li>
    </ul>
  ),
}
