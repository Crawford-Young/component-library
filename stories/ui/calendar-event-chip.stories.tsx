import type { Meta, StoryObj } from '@storybook/react'
import * as React from 'react'
import { CalendarEventChip } from '@/components/ui/calendar-event-chip'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'

const meta: Meta<typeof CalendarEventChip> = {
  title: 'Data/CalendarEventChip',
  component: CalendarEventChip,
  tags: ['autodocs'],
}

export default meta
type Story = StoryObj<typeof CalendarEventChip>

const chipStyle: React.CSSProperties = {
  position: 'absolute',
  top: '10%',
  height: '15%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}

const tallChipStyle: React.CSSProperties = {
  position: 'absolute',
  top: '5%',
  height: '30%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}

function ToggleableChipDemo({ event: base }: { readonly event: CalendarEvent }): React.JSX.Element {
  const [completed, setCompleted] = React.useState(base.completed ?? false)
  return (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip
        event={{ ...base, completed }}
        style={chipStyle}
        onToggleComplete={() => setCompleted((c) => !c)}
      />
    </div>
  )
}

/** Wires every adornment handler (edit/delete/complete-toggle/lock-toggle) so all four
 * cluster icons render, letting `completed`/`locked` toggle live via the chip's own controls. */
function FullClusterDemo({ event: base }: { readonly event: CalendarEvent }): React.JSX.Element {
  const [completed, setCompleted] = React.useState(base.completed ?? false)
  const [locked, setLocked] = React.useState(base.locked ?? false)
  return (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip
        event={{ ...base, completed, locked }}
        style={chipStyle}
        onEdit={() => {}}
        onDelete={() => {}}
        onToggleComplete={() => setCompleted((c) => !c)}
        onToggleLock={() => setLocked((l) => !l)}
      />
    </div>
  )
}

export const Default: Story = {
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '1',
      title: 'Team standup',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T09:30:00',
      color: 'blue',
    },
    style: chipStyle,
    onEdit: () => {},
    onDelete: () => {},
  },
}

/** With no actions wired, a popover taller than its room is a tab stop, so keys can scroll it. */
export const LongDescriptionReadOnly: Story = {
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: 'long-description',
      title: 'Quarterly review',
      start: '2026-05-04T14:00:00',
      end: '2026-05-04T15:00:00',
      description: Array.from(
        { length: 60 },
        (_, i) => `Agenda item ${i + 1}: results, risks and next steps.`,
      ).join(' '),
      color: 'violet',
    },
    style: chipStyle,
  },
}

export const WithDescription: Story = {
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '2',
      title: 'Design review',
      start: '2026-05-04T14:00:00',
      end: '2026-05-04T15:00:00',
      description: 'Review new component specs',
      color: 'violet',
    },
    style: chipStyle,
    onEdit: () => {},
    onDelete: () => {},
    onToggleComplete: () => {},
  },
}

/** Positioned by `left` / `top` only: with no width set, the chip sizes to its content. */
export const NoExplicitWidth: Story = {
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '1',
      title: 'Team standup',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T09:30:00',
      color: 'blue',
    },
    style: { position: 'absolute', top: '10%', left: 'calc(0% + 1px)' },
    onEdit: () => {},
    onDelete: () => {},
  },
}

export const Completed: Story = {
  render: (args) => <ToggleableChipDemo event={args.event} />,
  args: {
    event: {
      id: '5',
      title: 'Team standup',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T09:30:00',
      color: 'blue',
      completed: true,
      completable: true,
      streak: 12,
    },
    style: chipStyle,
    onEdit: () => {},
    onDelete: () => {},
    onToggleComplete: () => {},
  },
}

export const CompletableWithStreak: Story = {
  render: (args) => <ToggleableChipDemo event={args.event} />,
  args: {
    event: {
      id: '7',
      title: 'Morning run',
      start: '2026-05-04T07:00:00',
      end: '2026-05-04T08:00:00',
      color: 'orange',
      completable: true,
      streak: 12,
    },
    style: chipStyle,
    onToggleComplete: () => {},
  },
}

export const WithLocation: Story = {
  render: (args) => (
    <div className="relative h-64 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '3',
      title: 'Sprint planning',
      start: '2026-05-04T10:00:00',
      end: '2026-05-04T11:30:00',
      color: 'green',
      location: 'Conference Room B',
      description: 'Plan sprint 14 tickets and capacity',
    },
    style: tallChipStyle,
    onEdit: () => {},
    onDelete: () => {},
  },
}

export const GoogleCalendarStyle: Story = {
  render: (args) => (
    <div className="relative h-64 w-72 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '4',
      title: 'Product roadmap review',
      start: '2026-05-05T10:00:00',
      end: '2026-05-05T11:30:00',
      color: 'violet',
      location: 'Google Meet · meet.google.com/abc-defg',
      description: 'Review Q3 product priorities and resource allocation with leadership',
    },
    style: tallChipStyle,
    onEdit: () => {},
    onDelete: () => {},
  },
}

export const AdornmentCluster: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Full top-right adornment cluster, wired with every handler: quick edit (pencil) and quick delete (x) reveal on hover/focus-within via `motion-safe:` opacity, the checkbox is idle-visible because `completable` + `onToggleComplete` are both set, and the lock toggle is idle-visible because `onToggleLock` is wired. All four are DOM siblings of the trigger button, never nested inside it. Hover the chip (or focus it via Tab) to reveal quick edit/delete.',
      },
    },
  },
  render: (args) => <FullClusterDemo event={args.event} />,
  args: {
    event: {
      id: '8',
      title: 'Full cluster demo',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T09:45:00',
      color: 'blue',
      completable: true,
      locked: false,
    },
    style: chipStyle,
  },
}

interface LockableChipDemoProps {
  readonly event: CalendarEvent
  readonly lockLabel?: string
  readonly unlockLabel?: string
  readonly lockedLabel?: string
}

function LockableChipDemo({
  event: base,
  lockLabel,
  unlockLabel,
  lockedLabel,
}: LockableChipDemoProps): React.JSX.Element {
  const [locked, setLocked] = React.useState(base.locked ?? false)
  return (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip
        event={{ ...base, locked }}
        style={chipStyle}
        onEdit={() => {}}
        onDelete={() => {}}
        onToggleLock={() => setLocked((l) => !l)}
        lockLabel={lockLabel}
        unlockLabel={unlockLabel}
        lockedLabel={lockedLabel}
      />
    </div>
  )
}

export const LockedChip: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Locked event: the lock icon renders filled (`Lock`, not `LockOpen`) and the chip has no resize strips — `onMoveStart`/`onResizeStart` are never invoked while `locked` is `true`. The popover and quick edit/delete keep working regardless of lock state. Resize strips render only when `onResizeStart` is passed and the chip is unlocked.',
      },
    },
  },
  render: (args) => <LockableChipDemo event={args.event} />,
  args: {
    event: {
      id: '9',
      title: 'Locked event',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T10:00:00',
      color: 'red',
      locked: true,
    },
    style: chipStyle,
  },
}

export const CustomLockLabels: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'An app that calls the flag something else renames the lock button with `lockLabel` / `unlockLabel` (on `WeekCalendarView` too, which threads them to every chip). Here the button is named "Mark fixed" / "Unmark fixed"; the defaults stay "Lock event" / "Unlock event". Click the icon to toggle and hear the other label.',
      },
    },
  },
  render: (args) => (
    <LockableChipDemo event={args.event} lockLabel="Mark fixed" unlockLabel="Unmark fixed" />
  ),
  args: {
    event: {
      id: '10',
      title: 'Fixed event',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T10:00:00',
      color: 'teal',
      locked: true,
    },
    style: chipStyle,
  },
}

/** An app that calls locked events "fixed" renames the button and the word screen readers hear. */
export const LockedLabel: Story = {
  render: (args) => (
    <LockableChipDemo
      event={args.event}
      lockLabel="Mark fixed"
      unlockLabel="Unmark fixed"
      lockedLabel="fixed"
    />
  ),
  args: {
    event: {
      id: 'locked-label',
      title: 'Fixed event',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T10:00:00',
      color: 'red',
      locked: true,
    },
    style: chipStyle,
  },
}

export const LockedNoCheckbox: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Lock wired without `completable`/`onToggleComplete` — only the lock icon renders idle-visible, not a checkbox. The title's idle `pr-8` reserve assumes two always-visible icons (checkbox + lock) so it stays correct once a caller opts into completability later; with only the lock present this over-reserves a few pixels to the left of the icon. Cosmetic only — flagged here for eyeball review, not treated as a bug in this wave.",
      },
    },
  },
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '10',
      title: 'Lock only, no checkbox',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T09:30:00',
      color: 'amber',
      locked: false,
    },
    style: chipStyle,
    onEdit: () => {},
    onDelete: () => {},
    onToggleLock: () => {},
  },
}

export const LockedNoLockToggle: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A locked chip with no `onToggleLock`: nothing on the chip can unlock it, so the 16px resting lock is its only lock. A fine pointer (hover / focus) lets it step aside while the edit / delete cluster is revealed over the corner; a touch pointer never reveals the cluster, so the lock stays put through a sticky hover or focus after a tap.',
      },
    },
  },
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '11',
      title: 'Fixed by the host',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T10:00:00',
      color: 'amber',
      locked: true,
    },
    style: tallChipStyle,
    onEdit: () => {},
    onDelete: () => {},
  },
}

export const EditActivityAction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'When `event.activityId` is non-null AND `onEditActivity` is provided, the popover\'s action row gains an "Edit activity" button alongside Edit/Delete — click the chip to open the popover and see it. Absent either `activityId` or the handler, the action is omitted entirely.',
      },
    },
  },
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '11',
      title: 'Morning run',
      start: '2026-05-04T07:00:00',
      end: '2026-05-04T08:00:00',
      color: 'teal',
      activityId: 'act-morning-run',
    },
    style: chipStyle,
    onEdit: () => {},
    onDelete: () => {},
    onEditActivity: () => {},
  },
}

export const DuplicateAction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'When `onDuplicate` is provided, the popover\'s action row gains a "Duplicate" button alongside Edit/Delete — click the chip to open the popover and see it. It renders whenever the handler is present (no `activityId` requirement); clicking it closes the popover and fires `onDuplicate` with the event, taking no other action.',
      },
    },
  },
  render: (args) => (
    <div className="relative h-48 w-56 rounded border">
      <CalendarEventChip {...args} />
    </div>
  ),
  args: {
    event: {
      id: '12',
      title: 'Team standup',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T09:30:00',
      color: 'blue',
    },
    style: chipStyle,
    onEdit: () => {},
    onDelete: () => {},
    onDuplicate: () => {},
  },
}

export const ColorPalette: Story = {
  render: () => (
    <div className="relative h-[600px] w-72 rounded border p-2">
      {(
        [
          'default',
          'blue',
          'violet',
          'indigo',
          'teal',
          'cyan',
          'sky',
          'green',
          'lime',
          'amber',
          'orange',
          'red',
          'rose',
          'pink',
          'fuchsia',
        ] as const
      ).map((color) => (
        <div key={color} className="relative mb-1 h-8 w-full rounded border">
          <CalendarEventChip
            event={{
              id: color,
              title: color,
              start: '2026-05-04T09:00:00',
              end: '2026-05-04T10:00:00',
              color,
            }}
            style={{
              position: 'absolute',
              top: '0%',
              height: '100%',
              left: 'calc(0% + 1px)',
              width: 'calc(100% - 2px)',
            }}
          />
        </div>
      ))}
    </div>
  ),
}

const focusRingChip = (top: string, height: string, left = '1px', width = 'calc(100% - 2px)') =>
  ({ position: 'absolute', top, height, left, width }) satisfies React.CSSProperties

export const FocusRing: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Tab onto each chip (#288): a focused chip draws its ring inside its own box on all four sides, so the chip clipping its text never cuts it. The ring is two bands, an outer one in `--ring` that stands out from the page and an inner one in the text colour that stands out from the fill, whatever the colour (a named one, a `colorHex`, or an overlay chip with its 1px page-coloured edge). The cluster buttons draw the same ring.',
      },
    },
  },
  render: () => (
    <div className="relative h-72 w-64 rounded border">
      <CalendarEventChip
        event={{
          id: 'f1',
          title: 'Default colour',
          start: '2026-05-04T09:00:00',
          end: '2026-05-04T10:00:00',
        }}
        style={focusRingChip('4%', '20%')}
        onEdit={() => {}}
        onDelete={() => {}}
      />
      <CalendarEventChip
        event={{
          id: 'f2',
          title: 'Custom colour',
          start: '2026-05-04T10:00:00',
          end: '2026-05-04T11:00:00',
          colorHex: '#F6BF26',
        }}
        style={focusRingChip('28%', '20%')}
        onEdit={() => {}}
      />
      <CalendarEventChip
        event={{
          id: 'f3',
          title: 'Host block',
          start: '2026-05-04T11:00:00',
          end: '2026-05-04T13:00:00',
        }}
        style={focusRingChip('52%', '44%')}
      />
      <CalendarEventChip
        event={{
          id: 'f4',
          title: 'Overlay',
          start: '2026-05-04T11:30:00',
          end: '2026-05-04T12:30:00',
        }}
        style={focusRingChip('62%', '22%', '30%', '68%')}
        className="outline-1 outline-background"
      />
    </div>
  ),
}

/** Chip widths for NarrowTitles, px: from a plain colour block to a whole title. */
const NARROW_WIDTHS = [10, 14, 18, 22, 26, 30, 36, 42, 48] as const

interface NarrowTitleRow {
  readonly event: CalendarEvent
  /** The row's height, px: a tall chip, or a 15-minute one-line chip. */
  readonly height: number
}

const NARROW_TITLE_ROWS: readonly NarrowTitleRow[] = [
  {
    event: { id: 'n1', title: 'Water', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
    height: 48,
  },
  {
    event: {
      id: 'n2',
      title: 'Walk',
      start: '2026-05-04T10:00:00',
      end: '2026-05-04T10:15:00',
      color: 'teal',
    },
    height: 14,
  },
  {
    event: {
      id: 'n3',
      title: '☕ Coffee',
      start: '2026-05-04T11:00:00',
      end: '2026-05-04T12:00:00',
      color: 'amber',
    },
    height: 48,
  },
  {
    event: {
      id: 'n4',
      title: 'Work',
      start: '2026-05-04T13:00:00',
      end: '2026-05-04T17:00:00',
      color: 'violet',
      locked: true,
    },
    height: 48,
  },
  {
    event: {
      id: 'n5',
      title: '🍵 Tea',
      start: '2026-05-04T18:00:00',
      end: '2026-05-04T19:00:00',
      color: 'teal',
      locked: true,
    },
    height: 48,
  },
]

export const NarrowTitles: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Each row is one event at chip widths from 10px to 48px, each chip a size container as in `WeekCalendarView` (#297). A chip shows its title wherever a first letter and an ellipsis fit (2.15em of its text, 2.4em for an emoji first, as in "☕ Coffee"), so 26px shows "W…"; the locked "Work" and "🍵 Tea" drop their resting lock until the title also fits beside it; narrower, a plain colour block that keeps its full accessible name. The thresholds are in em, so they follow the chip\'s text size.',
      },
    },
  },
  render: () => (
    <div className="flex flex-col gap-2 p-2">
      {NARROW_TITLE_ROWS.map(({ event, height }) => (
        <div key={event.id} className="flex items-start gap-2">
          {NARROW_WIDTHS.map((width) => (
            <div key={width} className="relative" style={{ width, height }}>
              <CalendarEventChip
                event={{ ...event, id: `${event.id}-${width}` }}
                style={focusRingChip('0%', '100%', '0px', '100%')}
                className="[container-type:inline-size]"
                onToggleLock={event.locked === true ? () => {} : undefined}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
}

/** Chip widths for TitleFirst, px: a cut title, a whole title alone, and the title with its time. */
const TITLE_FIRST_WIDTHS = [48, 72, 120, 240] as const

const TITLE_FIRST_ROWS: readonly NarrowTitleRow[] = [
  {
    event: {
      id: 't1',
      title: 'Water the garden',
      start: '2026-05-04T09:30:00',
      end: '2026-05-04T09:45:00',
      color: 'blue',
    },
    height: 14,
  },
  {
    event: {
      id: 't2',
      title: 'Nap',
      start: '2026-05-04T10:00:00',
      end: '2026-05-04T10:15:00',
      color: 'violet',
    },
    height: 14,
  },
  {
    event: {
      id: 't3',
      title: 'Water the garden',
      start: '2026-05-04T09:30:00',
      end: '2026-05-04T10:30:00',
      color: 'blue',
      location: 'Back yard',
    },
    height: 56,
  },
]

export const TitleFirst: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Each row is one event at chip widths from 48px to 240px, each chip a size container as in `WeekCalendarView` (#337). A one-line (under 30 minutes) chip gives its title the room first: the start time joins the line only where the whole title fits beside it, so "Water the garden" shows whole and alone at 120px and with "9:30" at 240px; narrower, the title ellipsizes. A short title such as "Nap" keeps its time wherever both fit. The time stays in the accessible name and the popover. A tall chip is unchanged: title, time and location on their own lines.',
      },
    },
  },
  render: () => (
    <div className="flex flex-col gap-2 p-2">
      {TITLE_FIRST_ROWS.map(({ event, height }) => (
        <div key={event.id} className="flex flex-wrap items-start gap-2">
          {TITLE_FIRST_WIDTHS.map((width) => (
            <div key={width} className="relative shrink-0" style={{ width, height }}>
              <CalendarEventChip
                event={{ ...event, id: `${event.id}-${width}` }}
                style={focusRingChip('0%', '100%', '0px', '100%')}
                className="[container-type:inline-size]"
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
}

/** Chip widths for ShortStreak, px: the time and streak wrapped away, and beside the title. */
const SHORT_STREAK_WIDTHS = [120, 240] as const

export const ShortStreak: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A 15-minute chip with a 12-day streak at 120px and 240px, each chip a size container as in `WeekCalendarView` (#344). On the chip the streak rides the time line, so at 120px, where only the whole title fits, it wraps away with the start time; at 240px it shows beside them. The default popover always shows it ("12-day streak" under the time), so a sighted user can still see it.',
      },
    },
  },
  render: () => (
    <div className="flex flex-wrap items-start gap-2 p-2">
      {SHORT_STREAK_WIDTHS.map((width) => (
        <div key={width} className="relative shrink-0" style={{ width, height: 14 }}>
          <CalendarEventChip
            event={{
              id: `s-${width}`,
              title: 'Water the garden',
              start: '2026-05-04T09:30:00',
              end: '2026-05-04T09:45:00',
              color: 'green',
              streak: 12,
            }}
            style={focusRingChip('0%', '100%', '0px', '100%')}
            className="[container-type:inline-size]"
          />
        </div>
      ))}
      {/* No definite width: the chip sizes to its title, as before #345. */}
      <div className="inline-block" data-testid="shrink-to-fit">
        <CalendarEventChip
          event={{
            id: 's-fit',
            title: 'Water the garden',
            start: '2026-05-04T09:30:00',
            end: '2026-05-04T09:45:00',
            color: 'green',
          }}
          style={{}}
        />
      </div>
    </div>
  ),
}
