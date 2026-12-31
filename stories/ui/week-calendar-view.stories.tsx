import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import {
  WeekCalendarView,
  type DayWindow,
  type CreateActivityOption,
  type CreateRequest,
  type EventCreateMoreOptionsPayload,
} from '@/components/ui/week-calendar-view'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { EventCreateForm } from '@/components/ui/week-calendar-view/event-create-form'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { FormDialog } from '@/components/ui/form-dialog'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const meta: Meta<typeof WeekCalendarView> = {
  title: 'Data/WeekCalendarView',
  component: WeekCalendarView,
  argTypes: {
    use24h: { control: 'boolean' },
  },
}

export default meta
type Story = StoryObj<typeof WeekCalendarView>

const WEEK = '2026-05-04'

// Sun-first: [Sun, Mon, Tue, Wed, Thu, Fri, Sat]. Uniform 9–17 except Monday
// (wakes earlier, 6–17) and Friday (stays up later, 9–22) so per-day shading
// is visibly different across multiple days.
const PER_DAY_WINDOWS: readonly DayWindow[] = [
  { wake: 9, sleep: 17 },
  { wake: 6, sleep: 17 },
  { wake: 9, sleep: 17 },
  { wake: 9, sleep: 17 },
  { wake: 9, sleep: 17 },
  { wake: 9, sleep: 22 },
  { wake: 9, sleep: 17 },
]

export const Default: Story = {
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: '1',
        title: 'Team standup',
        start: '2026-05-04T09:00:00',
        end: '2026-05-04T09:30:00',
        color: 'blue',
        location: 'Google Meet',
      },
      {
        id: '2',
        title: 'Design review',
        start: '2026-05-05T14:00:00',
        end: '2026-05-05T15:30:00',
        color: 'violet',
        location: 'Figma',
        description: 'Review component specs',
      },
      {
        id: '3',
        title: 'Sprint planning',
        start: '2026-05-06T10:00:00',
        end: '2026-05-06T11:00:00',
        color: 'teal',
        location: 'Conference Room B',
      },
      {
        id: '4',
        title: 'Lunch',
        start: '2026-05-07T12:00:00',
        end: '2026-05-07T13:00:00',
        color: 'green',
      },
    ],
  },
}

export const CustomDisplay: Story = {
  args: {
    defaultWeekStart: WEEK,
    hourStart: 6,
    hourCount: 14,
    hourHeight: 56,
    events: [
      {
        id: '1',
        title: 'Early meeting',
        start: '2026-05-04T06:30:00',
        end: '2026-05-04T07:00:00',
        color: 'blue',
        location: 'Zoom',
      },
      {
        id: '2',
        title: 'Afternoon sync',
        start: '2026-05-05T15:00:00',
        end: '2026-05-05T16:00:00',
        color: 'violet',
      },
    ],
  },
}

export const Overlapping: Story = {
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: '1',
        title: 'Standup',
        start: '2026-05-04T09:00:00',
        end: '2026-05-04T09:30:00',
        color: 'blue',
      },
      {
        id: '2',
        title: 'Design sync',
        start: '2026-05-04T09:00:00',
        end: '2026-05-04T10:00:00',
        color: 'violet',
      },
      {
        id: '3',
        title: '1:1 with manager',
        start: '2026-05-04T09:15:00',
        end: '2026-05-04T09:45:00',
        color: 'green',
      },
    ],
  },
}

export const AllDay: Story = {
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: 'ad1',
        title: 'Conference',
        start: '2026-05-04T00:00:00',
        end: '2026-05-05T00:00:00',
        allDay: true,
        color: 'amber',
      },
      {
        id: 'ad2',
        title: 'Holiday',
        start: '2026-05-06T00:00:00',
        end: '2026-05-07T00:00:00',
        allDay: true,
        color: 'red',
        locked: true,
      },
      { id: '1', title: 'Team standup', start: '2026-05-04T09:00:00', end: '2026-05-04T09:30:00' },
    ],
  },
}

export const AllDayClickable: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'With `onEventClick`, all-day chips are buttons (#646): click, Enter or Space calls it with the same `(event, info)` a timed chip passes. Without it they stay inert labels, as in **AllDay**.',
      },
    },
  },
  args: AllDay.args,
  render: function AllDayClickableStory(args) {
    const [opened, setOpened] = React.useState<string | null>(null)
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {opened === null ? 'Click an all-day chip.' : `Opened: ${opened}`}
        </p>
        <WeekCalendarView {...args} onEventClick={(event) => setOpened(event.title)} />
      </div>
    )
  },
}

/** A locked all-day event at the week's end whose title is far wider than its column (#677). */
export const AllDayLongLocked: Story = {
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: 'ad1',
        title: 'Quarterly planning offsite with the whole company and every partner team',
        start: '2026-05-09T00:00:00',
        end: '2026-05-10T00:00:00',
        allDay: true,
        color: 'blue',
        locked: true,
      },
    ],
  },
}

export const AllDayLongLockedClickable: Story = {
  args: { ...AllDayLongLocked.args, onEventClick: () => {} },
}

export const EditAndDelete: Story = {
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: '1',
        title: 'Click to edit or delete',
        start: '2026-05-04T10:00:00',
        end: '2026-05-04T11:00:00',
        color: 'violet',
        location: 'Conference Room A',
        description: 'Open popover → Edit or Delete.',
      },
      {
        id: '2',
        title: 'Another editable event',
        start: '2026-05-05T14:00:00',
        end: '2026-05-05T15:00:00',
        color: 'teal',
      },
      {
        id: '3',
        title: 'Open popover → Mark complete',
        start: '2026-05-06T09:00:00',
        end: '2026-05-06T09:30:00',
        color: 'green',
      },
    ],
    onEventEdit: () => {},
    onEventDelete: () => {},
    onEventToggleComplete: () => {},
  },
}

export const Interactive: Story = {
  args: {
    defaultWeekStart: WEEK,
    hourHeight: 48,
    events: [
      {
        id: '1',
        title: 'Drag to move · Shift+drag = recurrence',
        start: '2026-05-04T09:00:00',
        end: '2026-05-04T10:00:00',
        color: 'blue',
      },
      {
        id: '2',
        title: 'Drag edge to resize',
        start: '2026-05-05T14:00:00',
        end: '2026-05-05T15:30:00',
        color: 'teal',
      },
    ],
    onEventCreate: () => {},
    onEventMove: () => {},
    onEventResize: () => {},
    onEventEdit: () => {},
  },
}

function EventCreatePopoverDemo(): React.JSX.Element {
  return (
    <div className="relative inline-block">
      <Popover open onOpenChange={() => {}}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="rounded border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground"
          >
            9:00 – 10:00 (drag anchor)
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" side="bottom" align="start">
          <EventCreateForm
            startSlot={36}
            endSlot={40}
            date="2026-05-04"
            dayCount={1}
            days={[new Date('2026-05-04T00:00:00')]}
            startDayIdx={0}
            currentDayIdx={0}
            onSubmit={() => {}}
            onCancel={() => {}}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}

export const CreateEventPopover: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The create popover WeekCalendarView opens after a drag-to-create gesture (a plain drag creates within its start day only; Shift+drag creates a separate one-off event on each day it crosses). Recurring creation moved app-side, so this surface carries no Repeat / Days / repeat-count controls — just title, color, all-day, times, location, and description.',
      },
    },
  },
  render: () => <EventCreatePopoverDemo />,
}

const CREATE_ACTIVITY_OPTIONS: readonly CreateActivityOption[] = [
  { id: 'act-1', label: 'Deep work', color: 'blue', defaultDurationMin: 90 },
  { id: 'act-2', label: 'Workout', color: 'green', defaultDurationMin: 45 },
  { id: 'act-3', label: 'Reading' },
]

function EventCreatePopoverActivityPickerDemo(): React.JSX.Element {
  const [newActivityRequest, setNewActivityRequest] = React.useState<string | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <div className="relative inline-block">
        <Popover open onOpenChange={() => {}}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="rounded border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground"
            >
              9:00 – 10:00 (drag anchor)
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" side="bottom" align="start">
            <EventCreateForm
              startSlot={36}
              endSlot={40}
              date="2026-05-04"
              dayCount={1}
              days={[new Date('2026-05-04T00:00:00')]}
              startDayIdx={0}
              currentDayIdx={0}
              createActivityOptions={CREATE_ACTIVITY_OPTIONS}
              onCreateActivityRequest={(slot) =>
                setNewActivityRequest(`${slot.start} – ${slot.end}`)
              }
              onSubmit={() => {}}
              onCancel={() => {}}
            />
          </PopoverContent>
        </Popover>
      </div>
      {newActivityRequest !== null && (
        <p className="text-xs text-muted-foreground">
          onCreateActivityRequest fired for slot: {newActivityRequest}
        </p>
      )}
    </div>
  )
}

export const CreateEventPopoverActivityPicker: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The activity picker sits at the top of the create popover when `createActivityOptions` is provided: "No activity" (default) · one item per option · "New activity…". "Deep work" and "Workout" carry a `defaultDurationMin` — selecting either reveals a "Use N min" snap button that recomputes the end time as start + N minutes (local wall-clock arithmetic). "Reading" has no default duration, so no snap button appears for it. Selecting an option seeds the title and color once per selection change — further edits to the title survive. Selecting "New activity…" fires `onCreateActivityRequest` with the drawn slot\'s ISO bounds (shown below the popover in this standalone demo); inside `WeekCalendarView` itself, that same selection also closes the create popover.',
      },
    },
  },
  render: () => <EventCreatePopoverActivityPickerDemo />,
}

function EventCreatePopoverActivityPickerNoNewActivityDemo(): React.JSX.Element {
  return (
    <div className="relative inline-block">
      <Popover open onOpenChange={() => {}}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="rounded border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground"
          >
            9:00 – 10:00 (drag anchor)
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" side="bottom" align="start">
          <EventCreateForm
            startSlot={36}
            endSlot={40}
            date="2026-05-04"
            dayCount={1}
            days={[new Date('2026-05-04T00:00:00')]}
            startDayIdx={0}
            currentDayIdx={0}
            createActivityOptions={CREATE_ACTIVITY_OPTIONS}
            onSubmit={() => {}}
            onCancel={() => {}}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}

export const CreateEventPopoverActivityPickerNoNewActivity: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'When `createActivityOptions` is provided but `onCreateActivityRequest` is not, the activity picker still renders "No activity" and one item per option, but omits the "New activity…" escape hatch — there is no handler to fire it into.',
      },
    },
  },
  render: () => <EventCreatePopoverActivityPickerNoNewActivityDemo />,
}

function CreateRequestReopenDemo(): React.JSX.Element {
  const [createRequest, setCreateRequest] = React.useState<CreateRequest | null>(null)
  // Simulate the app setting `createRequest` right after creating an activity: the
  // null→non-null transition reopens the create popover with the activity preselected.
  // 2026-05-04 is Monday of the displayed week; the slot ISO strings are local instants.
  React.useEffect(() => {
    const id = setTimeout(() => {
      setCreateRequest({
        slot: { start: '2026-05-04T09:00:00', end: '2026-05-04T10:30:00' },
        activityId: 'act-1',
      })
    }, 0)
    return () => clearTimeout(id)
  }, [])
  return (
    <WeekCalendarView
      defaultWeekStart={WEEK}
      events={[]}
      hourStart={8}
      hourCount={14}
      hourHeight={56}
      createActivityOptions={CREATE_ACTIVITY_OPTIONS}
      createRequest={createRequest}
      onCreateRequestDismiss={() => setCreateRequest(null)}
      onEventCreate={() => setCreateRequest(null)}
    />
  )
}

export const CreateRequestReopen: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Controlled reopen: when `createRequest` transitions to a non-null value, `WeekCalendarView` opens the create popover at the slot (day/time derived from the ISO bounds via local getters) with the activity preselected in the picker — title and color seed from the matching `createActivityOptions` entry, then any `draft` overrides apply on top. Submit flows through the existing `onEventCreate` path (payload carries `activityId`); dismissing without submit (Cancel / Escape / outside click) fires `onCreateRequestDismiss`. This demo sets `createRequest` on mount, so the popover opens with "Deep work" preselected.',
      },
    },
  },
  render: () => <CreateRequestReopenDemo />,
}

function CreateMoreOptionsDemo(): React.JSX.Element {
  const [events, setEvents] = React.useState<CalendarEvent[]>([])
  const [draft, setDraft] = React.useState<EventCreateMoreOptionsPayload | null>(null)
  return (
    <>
      <WeekCalendarView
        defaultWeekStart={WEEK}
        events={events}
        resyncToken={events.length}
        hourStart={8}
        hourCount={14}
        hourHeight={56}
        onEventCreate={(event) => setEvents((all) => [...all, { ...event, id: `e${all.length}` }])}
        onCreateMoreOptions={setDraft}
      />
      <FormDialog
        open={draft !== null}
        onOpenChange={() => setDraft(null)}
        title="New event"
        description={`${draft?.start.replace('T', ' ')} to ${draft?.end.replace('T', ' ')}`}
        submitLabel="Save"
        onSubmit={(e) => {
          const data = new FormData(e.currentTarget)
          setEvents((all) => [
            ...all,
            {
              ...draft!,
              id: `e${all.length}`,
              title: String(data.get('title')),
              location: String(data.get('location')),
            },
          ])
          setDraft(null)
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="more-title">Title</Label>
          <Input id="more-title" name="title" defaultValue={draft?.title} />
          <Label htmlFor="more-location">Location</Label>
          <Input id="more-location" name="location" defaultValue={draft?.location} />
        </div>
      </FormDialog>
    </>
  )
}

export const CreateMoreOptions: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'With `onCreateMoreOptions`, the create popover gets a **More options** button (`createMoreOptionsLabel` renames it). Pressing it closes the popover, creates nothing, and passes on the slot and everything typed so far (plus `dayCount`, more than 1 after a Shift+drag across days), so the app can open its own form filled in. Focus goes to that form, not back to the grid.',
      },
    },
  },
  render: () => <CreateMoreOptionsDemo />,
}

export const DuplicateAction: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'When `onEventDuplicate` is provided, the event popover renders a **Duplicate** action alongside Edit / Delete (no `activityId` requirement). Click a chip to open its popover, then **Duplicate** — the lib fires `onEventDuplicate` with the source event and closes the popover, taking no other action. The app then typically reopens the create popover seeded from the event via `createRequest` so the user can adjust the time before creating the copy.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: '1',
        title: 'Click → Duplicate',
        start: '2026-05-04T10:00:00',
        end: '2026-05-04T11:00:00',
        color: 'violet',
        location: 'Studio',
        description: 'Open the popover, then Duplicate.',
      },
    ],
    onEventDuplicate: () => {},
  },
}

export const QuickActions: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Every chip handler wired. On a fine pointer, quick edit, delete, the complete circle and the lock reveal on hover or focus; a fixed event (Deep work) shows its lock at rest. Each is a 24×24px target around a 12px icon (WCAG 2.5.8), so the title reserves 24px per button while they show and, at rest, only the resting lock. On a coarse pointer the chip shows no cluster, selected or not: a tap opens the popover, which carries complete and lock as 44px buttons. The e2e suite freezes the clock inside this week so the current-time label renders, and sweeps this story with axe `target-size` on in both themes.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: '1',
        title: 'Morning run',
        start: '2026-05-04T08:30:00',
        end: '2026-05-04T09:30:00',
        color: 'green',
        completable: true,
      },
      {
        id: '2',
        title: 'Deep work',
        start: '2026-05-05T10:00:00',
        end: '2026-05-05T12:00:00',
        color: 'indigo',
        completable: true,
        completed: true,
        locked: true,
      },
      {
        id: '3',
        title: 'Team standup',
        start: '2026-05-06T09:00:00',
        end: '2026-05-06T09:30:00',
        color: 'blue',
        completable: true,
      },
    ],
    onEventEdit: () => {},
    onEventDelete: () => {},
    onEventToggleComplete: () => {},
    onEventToggleLock: () => {},
  },
}

export const PhoneWidth: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Chips in the first, middle and last day columns, with every chip handler wired. On a phone neither side of a chip has room for the 288px event popover, so it opens below the chip and stays inside the viewport; with room beside the chip it opens to the right as on desktop. Below `sm` the chips render no quick-action cluster (#233): a tap anywhere on a chip, the short 30-minute one included, opens the popover, which carries Mark complete and Lock event.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    events: [
      {
        id: 'first',
        title: 'Sunday run',
        start: '2026-05-03T09:00:00',
        end: '2026-05-03T10:00:00',
        color: 'green',
      },
      {
        id: 'middle',
        title: 'Midweek sync',
        start: '2026-05-06T11:00:00',
        end: '2026-05-06T12:00:00',
        color: 'violet',
        location: 'Room 2',
      },
      {
        id: 'last',
        title: 'Saturday market',
        start: '2026-05-09T13:00:00',
        end: '2026-05-09T14:00:00',
        color: 'amber',
      },
      {
        id: 'short',
        title: 'Quick call',
        start: '2026-05-05T09:00:00',
        end: '2026-05-05T09:30:00',
        color: 'blue',
        completable: true,
      },
    ],
    onEventEdit: () => {},
    onEventDelete: () => {},
    onEventToggleComplete: () => {},
    onEventToggleLock: () => {},
  },
}

export const SleepMode: Story = {
  args: {
    defaultWeekStart: WEEK,
    hourStart: 0,
    hourCount: 24,
    hourHeight: 28,
    sleepEnabled: true,
    sleepStart: 23,
    sleepEnd: 7,
    events: [
      { id: '1', title: 'Team standup', start: '2026-05-04T09:00:00', end: '2026-05-04T09:30:00' },
    ],
  },
}

function AllHoursDemo() {
  const [showAll, setShowAll] = React.useState(false)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Switch id="all-hours" checked={showAll} onCheckedChange={setShowAll} />
        <Label htmlFor="all-hours" className="cursor-pointer text-xs">
          {showAll
            ? 'All hours (0–24h) — sleep bands are visual only, drag anywhere'
            : 'Working hours (6am–midnight)'}
        </Label>
      </div>
      <WeekCalendarView
        defaultWeekStart={WEEK}
        hourStart={showAll ? 0 : 6}
        hourCount={showAll ? 24 : 18}
        hourHeight={showAll ? 28 : 36}
        sleepEnabled={false}
        sleepStart={23}
        sleepEnd={7}
        events={[
          {
            id: '1',
            title: 'Team standup',
            start: '2026-05-04T09:00:00',
            end: '2026-05-04T09:30:00',
          },
          {
            id: '2',
            title: 'Late night call',
            start: '2026-05-05T23:30:00',
            end: '2026-05-06T00:00:00',
          },
        ]}
        onEventCreate={() => {}}
        onEventMove={() => {}}
        onEventResize={() => {}}
      />
    </div>
  )
}

export const AllHoursToggle: Story = {
  render: () => <AllHoursDemo />,
}

export const Use24h: Story = {
  args: {
    defaultWeekStart: WEEK,
    use24h: true,
    dayWindows: Array.from({ length: 7 }, () => ({ wake: 9, sleep: 17 })),
    events: [
      {
        id: '1',
        title: 'Team standup',
        start: '2026-05-04T09:00:00',
        end: '2026-05-04T09:30:00',
        color: 'blue',
        location: 'Google Meet',
      },
      {
        id: '2',
        title: 'Design review',
        start: '2026-05-05T14:00:00',
        end: '2026-05-05T15:30:00',
        color: 'violet',
        location: 'Figma',
        description: 'Review component specs',
      },
      {
        id: '3',
        title: 'Sprint planning',
        start: '2026-05-06T10:00:00',
        end: '2026-05-06T11:00:00',
        color: 'teal',
        location: 'Conference Room B',
      },
      {
        id: '4',
        title: 'Lunch',
        start: '2026-05-07T12:00:00',
        end: '2026-05-07T13:00:00',
        color: 'green',
      },
    ],
  },
}

export const PerDayWindows: Story = {
  args: {
    defaultWeekStart: WEEK,
    dayWindows: PER_DAY_WINDOWS,
    events: [
      { id: '1', title: 'Team standup', start: '2026-05-04T09:00:00', end: '2026-05-04T09:30:00' },
      {
        id: '2',
        title: 'Early Monday sync',
        start: '2026-05-04T06:30:00',
        end: '2026-05-04T07:00:00',
        color: 'blue',
      },
      {
        id: '3',
        title: 'Late Friday review',
        start: '2026-05-08T20:00:00',
        end: '2026-05-08T21:00:00',
        color: 'violet',
      },
    ],
  },
}

export const OvernightLocalVsUtc: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Proves day-membership now derives from the viewer's own LOCAL `Date` getters, never from slicing an ISO string's own written digits. Two events:\n\n" +
          '1. **"Real local overnight"** — `2026-05-04T23:00:00` to `2026-05-05T01:00:00`, written with no offset (local wall-clock, same as every other story in this file). 23:00 to 01:00 always spans two LOCAL calendar days for any viewer, so `WeekCalendarView` splits it into two chips: one ending at midnight on Mon 5/4, one starting at midnight on Tue 5/5.\n\n' +
          '2. **"UTC-overnight, not local"** — `2026-05-04T16:00:00-07:00` to `2026-05-04T18:00:00-07:00` (16:00–18:00 wall-clock in a fixed `-07:00` offset, e.g. `America/Phoenix`, which does not observe DST). As real instants those are `2026-05-04T23:00:00Z`–`2026-05-05T01:00:00Z` — the UTC representation crosses midnight (May 4 → May 5), which is exactly what the old ISO-substring logic keyed off and would have incorrectly split into two chips days apart. The fixed code parses each instant to a `Date` and reads `getFullYear/Month/Date()` in the viewer\'s own local timezone, so it renders as ONE chip whenever the interval does not also cross a local midnight FOR THAT VIEWER.\n\n' +
          "This demo's \"stays 1 chip\" claim is inherently viewer-timezone-dependent, not universal: a viewer whose own local midnight falls inside 23:00Z-01:00Z (roughly UTC to UTC+1, e.g. a browser running with timezoneId 'UTC') WILL see event 2 split too - that's the correct behavior for that viewer, not a bug, but it means this story visually contradicts its own title under a UTC-local viewer. `tests/e2e` pins `use.timezoneId: 'America/New_York'` in `playwright.config.ts` specifically so this story (and the axe entry checking it) render deterministically in CI regardless of the runner's host TZ (ubuntu-latest defaults to UTC) - if you open this story in your own browser to eyeball it, your OS/browser timezone must also be well clear of the UTC+/-1 band for event 2 to show as one chip.\n\n" +
          "Event 1's after-midnight continuation chip is drawn undimmed, like any other chip (#270 dropped its old `opacity-70`, which took white text to 3.45:1); the light-theme axe entry guards that.",
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 0,
    hourCount: 24,
    hourHeight: 32,
    events: [
      {
        id: 'local-overnight',
        title: 'Real local overnight (splits into 2)',
        start: '2026-05-04T23:00:00',
        end: '2026-05-05T01:00:00',
        color: 'indigo',
      },
      {
        id: 'utc-overnight',
        title: 'UTC-overnight only (stays 1 chip)',
        start: '2026-05-04T16:00:00-07:00',
        end: '2026-05-04T18:00:00-07:00',
        color: 'teal',
      },
    ],
  },
}

export const PerDayWindowsFullDay: Story = {
  args: {
    defaultWeekStart: WEEK,
    dayWindows: PER_DAY_WINDOWS,
    sleepEnabled: true,
    events: [
      { id: '1', title: 'Team standup', start: '2026-05-04T09:00:00', end: '2026-05-04T09:30:00' },
      {
        id: '2',
        title: 'Early Monday sync',
        start: '2026-05-04T06:30:00',
        end: '2026-05-04T07:00:00',
        color: 'blue',
      },
      {
        id: '3',
        title: 'Late Friday review',
        start: '2026-05-08T20:00:00',
        end: '2026-05-08T21:00:00',
        color: 'violet',
      },
    ],
  },
}

const RESYNC_DEMO_EVENTS: readonly CalendarEvent[] = [
  {
    id: '1',
    title: 'Team standup',
    start: '2026-05-04T09:00:00',
    end: '2026-05-04T09:30:00',
    color: 'blue',
  },
  {
    id: '2',
    title: 'Design review',
    start: '2026-05-05T14:00:00',
    end: '2026-05-05T15:30:00',
    color: 'violet',
  },
]

function ResyncTokenDemo(): React.JSX.Element {
  const [events, setEvents] = React.useState<readonly CalendarEvent[]>(RESYNC_DEMO_EVENTS)
  const [mutationCount, setMutationCount] = React.useState(0)
  const [resyncToken, setResyncToken] = React.useState(0)
  const [lastWeekChange, setLastWeekChange] = React.useState<string | null>(null)

  function mutateServerData(): void {
    const nextMutationCount = mutationCount + 1
    setMutationCount(nextMutationCount)
    setEvents((previous) =>
      previous.map((event) =>
        event.id === '1'
          ? { ...event, title: `Team standup (server update #${nextMutationCount})` }
          : event,
      ),
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={mutateServerData}
          className="rounded border border-border px-3 py-1.5 text-xs text-foreground"
        >
          Mutate server data
        </button>
        <button
          type="button"
          onClick={() => setResyncToken((token) => token + 1)}
          className="rounded border border-border px-3 py-1.5 text-xs text-foreground"
        >
          Bump resyncToken
        </button>
        <span className="text-xs text-muted-foreground">
          resyncToken: {resyncToken} · last onWeekChange:{' '}
          {lastWeekChange ?? '(none yet — navigate a week)'}
        </span>
      </div>
      <WeekCalendarView
        defaultWeekStart={WEEK}
        events={events}
        resyncToken={resyncToken}
        onWeekChange={setLastWeekChange}
        onEventMove={() => {}}
        onEventResize={() => {}}
      />
    </div>
  )
}

export const ResyncToken: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Demonstrates `onWeekChange` and `resyncToken` together. `events` and `resyncToken` live in this story's own state, standing in for a consumer that refetches server data.\n\n" +
          '**"Mutate server data"** updates the "Team standup" event\'s title in story state — simulating server truth diverging from what the calendar is currently showing — but does NOT change the rendered chip: `WeekCalendarView` copies `events` into internal `localEvents` once and only re-seeds on a `resyncToken` identity change, so an `events` prop mutation alone is invisible until the token bumps.\n\n' +
          '**"Bump resyncToken"** increments the token, which re-seeds `localEvents` from the current `events` prop — the chip title now picks up every mutation made since the last bump.\n\n' +
          'If you start a drag (move or resize an event) and bump the token mid-drag, the re-seed is deferred until the drag returns to idle, reading `events` as of that later moment — a resync can never yank an event out from under an in-progress drag.\n\n' +
          "`onWeekChange` fires with the new week's Sunday local-ISO date only when navigation actually changes the displayed week (never on mount, never for a same-week selection) — the chrome above echoes the last payload received; use the nav bar to see it update.",
      },
    },
  },
  render: () => <ResyncTokenDemo />,
}

const VIEW_EVENTS: readonly CalendarEvent[] = [
  {
    id: 'v1',
    title: 'Standup',
    start: '2026-05-04T09:00:00',
    end: '2026-05-04T09:30:00',
    color: 'blue',
  },
  {
    id: 'v2',
    title: 'Design review',
    start: '2026-05-05T14:00:00',
    end: '2026-05-05T15:30:00',
    color: 'violet',
  },
  {
    id: 'v3',
    title: 'Planning',
    start: '2026-05-06T10:00:00',
    end: '2026-05-06T11:00:00',
    color: 'green',
  },
  {
    id: 'v4',
    title: 'Retro',
    start: '2026-05-07T15:00:00',
    end: '2026-05-07T16:00:00',
    color: 'amber',
  },
]

export const DayView: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`dayCount={1}`: a single day column starting on the anchor date. The nav bar steps one day at a time.',
      },
    },
  },
  args: {
    dayCount: 1,
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 10,
    events: VIEW_EVENTS,
  },
}

export const FourDayView: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`dayCount={4}`: four columns starting on the anchor date; prev / next step four days.',
      },
    },
  },
  args: {
    dayCount: 4,
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 10,
    events: VIEW_EVENTS,
  },
}

const THREE_DAY_PHONE_EVENTS: readonly CalendarEvent[] = [
  {
    id: 'p1',
    title: 'Early run',
    start: '2026-05-04T06:00:00',
    end: '2026-05-04T07:00:00',
    color: 'green',
  },
  {
    id: 'p2',
    title: 'Standup',
    start: '2026-05-05T09:00:00',
    end: '2026-05-05T09:30:00',
    color: 'blue',
  },
  {
    id: 'p3',
    title: 'Planning',
    start: '2026-05-06T10:00:00',
    end: '2026-05-06T11:30:00',
    color: 'violet',
  },
]

export const ThreeDayPhone: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "A read-only 3-day view for a phone (open at 390px): `dayCount={3}` with `hourStart={7}` and no mutation handlers, so chips show no drag or resize affordances. `hourStart` applies to read-only views like any other. The window still grows to fit every timed event, so Monday's 06:00 run pulls the first hour label up to 6am; set `fixedWindow` (see `ThreeDayPhoneFixed`) to hold it at 7am.",
      },
    },
  },
  args: {
    dayCount: 3,
    defaultWeekStart: WEEK,
    hourStart: 7,
    hourCount: 8,
    events: THREE_DAY_PHONE_EVENTS,
  },
}

export const ThreeDayPhoneFixed: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`ThreeDayPhone` with `fixedWindow`: the grid starts exactly at `hourStart={7}` even though read-only, and the 06:00 run, wholly outside, is counted in a marker above the grid instead of growing it.',
      },
    },
  },
  args: {
    ...ThreeDayPhone.args,
    fixedWindow: true,
  },
}

export const WeekAlignDate: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`weekAlign="date"`: a 7-day week that starts on the anchor date (Saturday 2 May here, so Sat..Fri) instead of its Sunday. Prev / next step 7 days from the anchor. `dayWindows` follow each column\'s real weekday: Monday wakes at 6, Friday (the last column) stays up until 22.',
      },
    },
  },
  args: {
    weekAlign: 'date',
    defaultWeekStart: '2026-05-02',
    dayWindows: PER_DAY_WINDOWS,
    events: [
      ...VIEW_EVENTS,
      {
        id: 'v5',
        title: 'Late Friday review',
        start: '2026-05-08T20:00:00',
        end: '2026-05-08T21:00:00',
        color: 'violet',
      },
    ],
  },
}

export const ExpandedDate: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`expandedDate="2026-05-06"`: Wednesday\'s column is about twice as wide as the others, which shrink equally (a consumer passes today\'s date). The day headers, all-day row and hour grid keep one set of widths. On a narrow screen no column goes below 40px, so Wednesday takes what the others leave. Applies at `dayCount` 7 and 3.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    expandedDate: '2026-05-06',
    hourStart: 8,
    hourCount: 10,
    events: [
      ...VIEW_EVENTS,
      {
        id: 'x1',
        title: 'Supplier call',
        start: '2026-05-06T10:30:00',
        end: '2026-05-06T11:30:00',
        color: 'violet',
      },
      {
        id: 'x2',
        title: 'Harbour festival weekend',
        start: '2026-05-06T00:00:00',
        end: '2026-05-07T00:00:00',
        allDay: true,
        color: 'amber',
      },
      {
        id: 'x3',
        title: 'Inventory count',
        start: '2026-05-08T00:00:00',
        end: '2026-05-09T00:00:00',
        allDay: true,
        color: 'green',
      },
    ],
  },
}

const SELECTION_EVENTS: readonly CalendarEvent[] = VIEW_EVENTS

export const Selection: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Multi-select is opt-in via `selectionToolbar`. Ctrl/Cmd+click chips (or long-press on touch, then tap other timed events) to select; the toolbar offers moves, delete and clear through the selection ctx. Escape, or a tap or click on an empty cell, clears.',
      },
    },
  },
  args: {
    dayCount: 4,
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 10,
    events: SELECTION_EVENTS,
    selectionToolbar: (ctx) => (
      <>
        <span className="text-xs text-muted-foreground">{ctx.selectedEvents.length} selected</span>
        <button
          type="button"
          className="rounded border px-2 py-1 text-xs"
          onClick={() => ctx.moveByDays(1)}
        >
          Move +1 day
        </button>
        <button
          type="button"
          className="rounded border px-2 py-1 text-xs"
          onClick={ctx.deleteSelected}
        >
          Delete
        </button>
        <button type="button" className="rounded border px-2 py-1 text-xs" onClick={ctx.clear}>
          Clear
        </button>
      </>
    ),
  },
}

function formatDay(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function TouchSwipeDemo(): React.JSX.Element {
  const [date, setDate] = React.useState(() => new Date(2026, 4, 4))
  const end = new Date(date)
  end.setDate(end.getDate() + 3)
  return (
    <div className="flex flex-col gap-2">
      <p data-testid="visible-range" className="text-sm font-medium">
        {formatDay(date)} – {formatDay(end)}
      </p>
      <WeekCalendarView
        dayCount={4}
        date={date}
        onDateChange={(next) => setDate(next)}
        hideNav
        hourStart={8}
        hourCount={10}
        events={VIEW_EVENTS}
      />
    </div>
  )
}

export const TouchSwipe: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Phone-style 4-day view with the built-in nav hidden and `date` driven by the app. Swipe left / right on a day header, empty cell or event (touch) to step four days; the range above follows.',
      },
    },
  },
  render: () => <TouchSwipeDemo />,
}

export const HoverShrinkCreate: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'With `hoverShrinkCreate`, hovering the right edge of a chip with a mouse or pen shrinks it to 70% of its column slot, and a normal drag in the freed area creates an event beside it. The chip restores when the pointer leaves its full-width box or the grid, when a move or resize press on it starts, and when a press is released; it stays shrunk through a create drag. Touch is unchanged, and `prefers-reduced-motion` resizes instantly with no transition. Needs `onEventCreate`; default off. The edge strip starts below the quick-action cluster on a tall chip and stops above the 6px end resize handle; a 30-minute chip (`Quick sync`) keeps an 8px strip between them, and a 15-minute chip (`Stretch`) its whole right edge.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hoverShrinkCreate: true,
    onEventCreate: () => {},
    onEventMove: () => {},
    onEventResize: () => {},
    onEventEdit: () => {},
    // Wired so the quick-action cluster (and its lock button) shows on every chip.
    onEventToggleLock: () => {},
    events: [
      {
        id: 'hs1',
        title: 'Planning block',
        start: '2026-05-06T09:00:00',
        end: '2026-05-06T12:00:00',
        color: 'indigo',
      },
      {
        id: 'hs2',
        title: 'Lunch',
        start: '2026-05-06T13:00:00',
        end: '2026-05-06T14:00:00',
        color: 'green',
      },
      {
        id: 'hs3',
        title: 'Quick sync',
        start: '2026-05-07T09:00:00',
        end: '2026-05-07T09:30:00',
        color: 'blue',
      },
      {
        id: 'hs4',
        title: 'Stretch',
        start: '2026-05-07T11:00:00',
        end: '2026-05-07T11:15:00',
        color: 'green',
      },
    ],
  },
}

// A packed week (#268): an all-day Work block with 5-minute Water reminders inside it, 15-minute
// routines back to back, events starting inside Work, and two same-start imported items.
function denseDay(day: string, prefix: string): CalendarEvent[] {
  return [
    {
      id: `${prefix}-work`,
      title: 'Work',
      start: `${day}T08:30:00`,
      end: `${day}T17:00:00`,
      color: 'indigo',
      locked: true,
    },
    ...['10:00', '12:30', '15:00'].map((t, i) => ({
      id: `${prefix}-water-${i}`,
      title: 'Water',
      start: `${day}T${t}:00`,
      end: `${day}T${t.slice(0, 3)}${String(Number(t.slice(3)) + 5).padStart(2, '0')}:00`,
      color: 'blue' as const,
      completable: true,
    })),
  ]
}

const DENSE_EVENTS: readonly CalendarEvent[] = [
  ...denseDay('2026-05-04', 'mon'),
  {
    id: 'mon-stretch',
    title: 'Stretch',
    start: '2026-05-04T06:30:00',
    end: '2026-05-04T06:45:00',
    color: 'green',
    completable: true,
  },
  {
    id: 'mon-breakfast',
    title: 'Breakfast',
    start: '2026-05-04T06:45:00',
    end: '2026-05-04T07:00:00',
    color: 'amber',
    completable: true,
  },
  {
    id: 'mon-shower',
    title: 'Shower',
    start: '2026-05-04T07:00:00',
    end: '2026-05-04T07:15:00',
    color: 'violet',
    completable: true,
  },
  {
    id: 'mon-sync',
    title: 'Team sync',
    start: '2026-05-04T13:30:00',
    end: '2026-05-04T14:30:00',
    color: 'green',
  },
  ...denseDay('2026-05-05', 'tue'),
  {
    id: 'tue-lunch',
    title: 'Lunch',
    start: '2026-05-05T12:00:00',
    end: '2026-05-05T12:45:00',
    color: 'amber',
  },
  {
    id: 'tue-game-1',
    title: 'Team A at Team B',
    start: '2026-05-05T18:00:00',
    end: '2026-05-05T19:00:00',
    color: 'rose',
  },
  {
    id: 'tue-game-2',
    title: 'Team A at Team B',
    start: '2026-05-05T18:00:00',
    end: '2026-05-05T19:00:00',
    color: 'violet',
  },
  ...denseDay('2026-05-06', 'wed'),
  {
    id: 'wed-design',
    title: 'Design review',
    start: '2026-05-06T10:30:00',
    end: '2026-05-06T11:30:00',
    color: 'violet',
  },
  {
    id: 'wed-code',
    title: 'Code review',
    start: '2026-05-06T10:45:00',
    end: '2026-05-06T11:45:00',
    color: 'green',
  },
  {
    id: 'thu-stretch',
    title: 'Stretch',
    start: '2026-05-07T07:00:00',
    end: '2026-05-07T07:15:00',
    color: 'green',
    completable: true,
  },
  {
    id: 'thu-breakfast',
    title: 'Breakfast',
    start: '2026-05-07T07:15:00',
    end: '2026-05-07T07:30:00',
    color: 'amber',
    completable: true,
  },
  {
    id: 'thu-shower',
    title: 'Shower',
    start: '2026-05-07T07:30:00',
    end: '2026-05-07T07:45:00',
    color: 'violet',
    completable: true,
  },
  {
    id: 'thu-gym',
    title: 'Gym',
    start: '2026-05-07T17:30:00',
    end: '2026-05-07T18:30:00',
    color: 'rose',
    completable: true,
  },
  ...denseDay('2026-05-08', 'fri'),
]

export const DenseWeek: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A packed week (#268) with every chip handler wired. Work keeps its full width; an event starting inside it renders on top, indented from the left; only events starting within 30 minutes of each other share columns. Events under 30 minutes are one-line chips (title and start time). The complete and lock buttons reveal on hover or focus; a fixed event shows its lock at rest. Selection is on, so a long press on a touch screen selects a chip; on touch, complete and lock live in the popover as 44px buttons.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 6,
    hourCount: 14,
    events: DENSE_EVENTS,
    onEventEdit: () => {},
    onEventDelete: () => {},
    onEventToggleComplete: () => {},
    onEventToggleLock: () => {},
    selectionToolbar: (ctx) => (
      <>
        <span className="text-xs text-muted-foreground">{ctx.selectedEvents.length} selected</span>
        <button type="button" className="rounded border px-2 py-1 text-xs" onClick={ctx.clear}>
          Clear
        </button>
      </>
    ),
  },
}

export const DenseDay: Story = {
  args: { ...DenseWeek.args, dayCount: 1 },
}

export const DenseDaySelected: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'DenseDay with Team sync selected: an overlay chip drawn over Work, reaching the right edge of the view. Its selection ring shows on all four sides (#436); in forced colours it is a Highlight outline, apart from the focus edge (#435).',
      },
    },
  },
  args: { ...DenseDay.args, defaultSelectedEventIds: ['mon-sync'] },
}

export const DenseDaySelectedAtEnd: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'DenseDay on Tuesday with the grid ending at 7 PM and both Team A at Team B chips selected: side by side, each ending where the grid ends, the right one also reaching the right edge of the view. Each selection ring shows on all four sides (#436).',
      },
    },
  },
  args: {
    ...DenseDay.args,
    defaultWeekStart: '2026-05-05',
    hourStart: 18,
    hourCount: 1,
    defaultSelectedEventIds: ['tue-game-1', 'tue-game-2'],
  },
}

// #277: arbitrary per-event colours (`colorHex`), light and dark, timed, all-day and short.
const CUSTOM_COLOR_EVENTS: readonly CalendarEvent[] = [
  {
    id: 'cc-ad1',
    title: 'Offsite',
    start: '2026-05-04T00:00:00',
    end: '2026-05-05T00:00:00',
    allDay: true,
    colorHex: '#F6BF26',
  },
  {
    id: 'cc-ad2',
    title: 'Public holiday',
    start: '2026-05-06T00:00:00',
    end: '2026-05-07T00:00:00',
    allDay: true,
    colorHex: '#616161',
  },
  {
    id: 'cc1',
    title: 'Sunrise run',
    start: '2026-05-04T09:00:00',
    end: '2026-05-04T10:30:00',
    colorHex: '#F6BF26',
    location: 'Riverside path',
  },
  {
    id: 'cc2',
    title: 'Vendor call',
    start: '2026-05-04T11:00:00',
    end: '2026-05-04T11:15:00',
    colorHex: '#039BE5',
  },
  {
    id: 'cc3',
    title: 'Garden club',
    start: '2026-05-05T09:00:00',
    end: '2026-05-05T10:00:00',
    colorHex: '#33B679',
    completable: true,
  },
  {
    id: 'cc4',
    title: 'Fixed review',
    start: '2026-05-05T13:00:00',
    end: '2026-05-05T14:30:00',
    colorHex: '#7986CB',
    locked: true,
  },
  {
    id: 'cc5',
    title: 'Pottery class',
    start: '2026-05-06T10:00:00',
    end: '2026-05-06T11:30:00',
    colorHex: '#E67C73',
    completable: true,
    completed: true,
  },
  {
    id: 'cc6',
    title: 'Quick check-in',
    start: '2026-05-06T14:00:00',
    end: '2026-05-06T14:20:00',
    colorHex: '#616161',
  },
  {
    id: 'cc7',
    title: 'Blank canvas',
    start: '2026-05-07T09:00:00',
    end: '2026-05-07T10:00:00',
    colorHex: '#FFFFFF',
  },
  {
    id: 'cc8',
    title: 'Night shift handover',
    start: '2026-05-07T11:00:00',
    end: '2026-05-07T12:00:00',
    colorHex: '#000000',
  },
  {
    id: 'cc9',
    title: 'Shorthand hex',
    start: '2026-05-08T09:00:00',
    end: '2026-05-08T10:00:00',
    colorHex: '#0af',
  },
  {
    id: 'cc10',
    title: 'Invalid hex falls back',
    start: '2026-05-08T11:00:00',
    end: '2026-05-08T12:00:00',
    color: 'violet',
    colorHex: 'teal',
  },
]

export const CustomColors: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "`colorHex` paints an event in any `#rgb` / `#rrggbb` colour, winning over `color` (e.g. an imported calendar's own colour). Only the background is needed: the text is black or white, whichever has the higher contrast, so it always reaches 4.5:1. Timed chips, one-line short chips, the all-day row and the drag ghost all use it; an invalid value falls back to `color`. Every chip handler is wired, so the hover cluster, a locked chip's resting lock and the completed line-through show on custom colours.",
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 8,
    events: CUSTOM_COLOR_EVENTS,
    onEventMove: () => {},
    onEventResize: () => {},
    onEventEdit: () => {},
    onEventDelete: () => {},
    onEventToggleComplete: () => {},
    onEventToggleLock: () => {},
  },
}

export const OutsideHourWindow: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A 9am–5pm window (`hourStart` 9, `hourCount` 8) with events before and after it (#269). The grid grows to hold every timed event on the shown days, here 6am–8pm, so the 6:30 swim and the 7pm supper sit at their real times instead of being pinned to the top or drawn off the grid.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 9,
    hourCount: 8,
    events: [
      {
        id: 'ohw-swim',
        title: 'Lake swim',
        start: '2026-05-04T06:30:00',
        end: '2026-05-04T07:30:00',
        color: 'blue',
      },
      {
        id: 'ohw-sync',
        title: 'Crew sync',
        start: '2026-05-04T09:00:00',
        end: '2026-05-04T10:00:00',
      },
      {
        id: 'ohw-supper',
        title: 'Supper club',
        start: '2026-05-06T19:00:00',
        end: '2026-05-06T20:00:00',
        color: 'rose',
      },
    ],
  },
}

export const FixedWindow: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'An 8am–8pm window held fixed (`fixedWindow`, #338): events outside it never grow the grid. The 6:30 run and the 7pm class cross its edges, so each is drawn clipped, its cut edge square and without a resize strip; the dawn swim and the late film lie wholly outside, so they are not drawn but counted in an "N outside hours" marker at the edge they fall past (#371; no sleep settings here, so not "while asleep"), which lists them with their popover actions. The red-eye flight from Wednesday night is counted after 8pm on Wednesday and shows only its Thursday morning part, cut at 8am. On Friday the 6am shift, clipped to start at 8am, shares its column with the 8:15 sync, since overlap is laid out on the clipped spans. On Saturday the closing shift runs to 11pm but only its first 15 minutes (7:45–8:00) show, so it is drawn as one line like any short event (#350). Compare `OutsideHourWindow`, where the window grows instead.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 12,
    fixedWindow: true,
    onEventMove: () => {},
    onEventResize: () => {},
    events: [
      {
        id: 'fw-swim',
        title: 'Dawn swim',
        start: '2026-05-04T05:30:00',
        end: '2026-05-04T06:30:00',
        color: 'blue',
      },
      {
        id: 'fw-run',
        title: 'Hill run',
        start: '2026-05-04T06:30:00',
        end: '2026-05-04T09:00:00',
        color: 'teal',
      },
      {
        id: 'fw-sync',
        title: 'Crew sync',
        start: '2026-05-04T10:00:00',
        end: '2026-05-04T11:00:00',
      },
      {
        id: 'fw-class',
        title: 'Pottery class',
        start: '2026-05-05T19:00:00',
        end: '2026-05-05T21:30:00',
        color: 'violet',
      },
      {
        id: 'fw-film',
        title: 'Late film',
        start: '2026-05-05T21:30:00',
        end: '2026-05-05T23:30:00',
        color: 'rose',
      },
      {
        id: 'fw-flight',
        title: 'Red-eye flight',
        start: '2026-05-06T22:00:00',
        end: '2026-05-07T09:30:00',
        color: 'indigo',
      },
      {
        id: 'fw-shift',
        title: 'Early shift',
        start: '2026-05-08T06:00:00',
        end: '2026-05-08T10:00:00',
        color: 'amber',
      },
      {
        id: 'fw-handover',
        title: 'Handover sync',
        start: '2026-05-08T08:15:00',
        end: '2026-05-08T09:00:00',
        color: 'cyan',
      },
      {
        id: 'fw-closing',
        title: 'Closing shift',
        start: '2026-05-09T19:45:00',
        end: '2026-05-09T23:00:00',
        color: 'rose',
      },
    ],
  },
}

// #371: awake 7am-10pm on weekdays and 9am-11pm at the weekend, so a fixed window is the 7am-11pm
// union and every event wholly outside it falls in sleep.
const SLEEP_ZONE_WINDOWS: readonly DayWindow[] = [
  { wake: 9, sleep: 23 },
  { wake: 7, sleep: 22 },
  { wake: 7, sleep: 22 },
  { wake: 7, sleep: 22 },
  { wake: 7, sleep: 22 },
  { wake: 7, sleep: 22 },
  { wake: 9, sleep: 23 },
]

export const FixedWindowSleepEvents: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A `fixedWindow` held to the `dayWindows` union, 7am–11pm (#371). Events wholly outside it are not drawn on the grid: each day with any gets a "N while asleep" marker at the edge they fall past, above the grid for those before wake and below it for those after sleep. A marker is a button named by the count, the edge and the day; it opens a list of those events as chips, each with its own popover (edit, delete, lock, complete), so a hidden event stays reachable by mouse, keyboard and touch. Monday has two early events before 7am; Tuesday a late film after 11pm; the red-eye from Wednesday night is counted after 11pm on Wednesday and before 7am on Thursday, where its continuation is read-only as on the grid. In a column too narrow for the words, the marker shows the moon and the count (its name is unchanged). With no sleep settings the marker reads "N outside hours" instead (see `FixedWindow`).',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    dayWindows: SLEEP_ZONE_WINDOWS,
    fixedWindow: true,
    onEventEdit: () => {},
    onEventDelete: () => {},
    onEventToggleLock: () => {},
    events: [
      {
        id: 'sz-swim',
        title: 'Dawn swim',
        start: '2026-05-04T05:30:00',
        end: '2026-05-04T06:15:00',
        color: 'blue',
      },
      {
        id: 'sz-stretch',
        title: 'Stretch',
        start: '2026-05-04T06:15:00',
        end: '2026-05-04T06:45:00',
        color: 'teal',
      },
      {
        id: 'sz-sync',
        title: 'Crew sync',
        start: '2026-05-04T10:00:00',
        end: '2026-05-04T11:00:00',
      },
      {
        id: 'sz-film',
        title: 'Late film',
        start: '2026-05-05T23:15:00',
        end: '2026-05-05T23:59:00',
        color: 'rose',
      },
      {
        id: 'sz-flight',
        title: 'Red-eye flight',
        start: '2026-05-06T23:30:00',
        end: '2026-05-07T05:00:00',
        color: 'indigo',
      },
      {
        id: 'sz-lunch',
        title: 'Lunch',
        start: '2026-05-07T12:00:00',
        end: '2026-05-07T13:00:00',
        color: 'green',
      },
    ],
  },
}

// #287: events nested inside a longer one of the same colour, with and without `colorHex`.
const NESTED_EVENTS: readonly CalendarEvent[] = [
  { id: 'n-host', title: 'Studio block', start: '2026-05-04T08:30:00', end: '2026-05-04T17:00:00' },
  { id: 'n-15', title: 'Water', start: '2026-05-04T10:00:00', end: '2026-05-04T10:15:00' },
  { id: 'n-30', title: 'Stretch', start: '2026-05-04T11:30:00', end: '2026-05-04T12:00:00' },
  { id: 'n-60', title: 'Reading hour', start: '2026-05-04T14:00:00', end: '2026-05-04T15:00:00' },
  {
    id: 'nh-host',
    title: 'Field day',
    start: '2026-05-05T08:30:00',
    end: '2026-05-05T17:00:00',
    colorHex: '#039BE5',
  },
  {
    id: 'nh-15',
    title: 'Snack',
    start: '2026-05-05T10:00:00',
    end: '2026-05-05T10:15:00',
    colorHex: '#039BE5',
  },
  {
    id: 'nh-30',
    title: 'Check-in',
    start: '2026-05-05T11:30:00',
    end: '2026-05-05T12:00:00',
    colorHex: '#039BE5',
  },
  {
    id: 'nh-60',
    title: 'Survey walk',
    start: '2026-05-05T14:00:00',
    end: '2026-05-05T15:00:00',
    colorHex: '#039BE5',
  },
]

export const NestedOverlay: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Events drawn on top of a longer one of the same colour (#287): Monday in the default colour, Tuesday in a `colorHex`. Each chip drawn over another event has a 1px edge in the page background colour, so it reads as its own event. On a narrow chip the title wins: the start time shows only when it fits whole beside at least the first letter of the title, and is otherwise dropped (it stays in the accessible name).',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 10,
    events: NESTED_EVENTS,
    onEventEdit: () => {},
    onEventDelete: () => {},
  },
}

/** The frame `NarrowOverlap` sits in: a 390px phone's 7-day Week grid (#362). */
const NARROW_FRAME_PX = 310

export const NarrowOverlap: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Two events starting at the same time in a 310px frame, a 390px phone's 7-day grid (#362). Halves of a ~37px column would be too narrow for either title, so the pair cascades: the first by tie order keeps the full column, and the other is drawn over it, at least as wide as a title needs and clear of the first one's title start. In a column wide enough for two titles (a 640px grid or wider) the pair still splits in halves. The title floor follows the chip's font size and an emoji-first title's larger claim. Touch: an event covered in a cascade is reached by tapping its day header (the column widens to 3fr and the pair lays out as halves again; a group of 4 or more still cascades there at phone width); pointer and keyboard reach every chip as they are.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div data-testid="narrow-frame" style={{ width: NARROW_FRAME_PX }}>
        <Story />
      </div>
    ),
  ],
  args: {
    defaultWeekStart: WEEK,
    dayCount: 7,
    hourStart: 8,
    hourCount: 4,
    events: [
      { id: 'run', title: 'Run', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
      { id: 'gym', title: 'Gym', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
    ],
  },
}

/** The frame `NarrowOverlapGroups` sits in: a 640px grid, ~83px columns (#367). */
const GROUPS_FRAME_PX = 640

export const NarrowOverlapGroups: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Groups of three and four events starting together (and a pair, one emoji-first, on the third day) in a 640px grid, ~83px columns (#367). Quarters of a column that narrow are too narrow for any title, and thirds only just miss the title floor, so each group cascades: the first keeps the column and the others are drawn over it, wide enough for a title and clear of the earlier title starts.',
      },
    },
  },
  decorators: [
    (Story) => (
      <div data-testid="groups-frame" style={{ width: GROUPS_FRAME_PX }}>
        <Story />
      </div>
    ),
  ],
  args: {
    defaultWeekStart: WEEK,
    dayCount: 7,
    hourStart: 8,
    hourCount: 4,
    events: [
      { id: 't1', title: 'Gym', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
      { id: 't2', title: 'Run', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
      { id: 't3', title: 'Yoga', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
      { id: 'f1', title: 'Swim', start: '2026-05-05T09:00:00', end: '2026-05-05T10:00:00' },
      { id: 'f2', title: 'Bike', start: '2026-05-05T09:00:00', end: '2026-05-05T10:00:00' },
      { id: 'f3', title: 'Read', start: '2026-05-05T09:00:00', end: '2026-05-05T10:00:00' },
      { id: 'f4', title: 'Cook', start: '2026-05-05T09:00:00', end: '2026-05-05T10:00:00' },
      { id: 'e1', title: 'Rest', start: '2026-05-06T09:00:00', end: '2026-05-06T10:00:00' },
      { id: 'e2', title: '🏃 Lap', start: '2026-05-06T09:00:00', end: '2026-05-06T10:00:00' },
    ],
  },
}

export const RecurringOvernightFromPreviousWeek: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "A weekly Friday 20:00 to Monday 08:00 series (first instance Fri 1 May) viewed in the week of Sun 10 May (#382). Fri 8 May's instance began before this week, so its continuation still draws: all of Sunday 10 and Monday 11 until 08:00. Friday 15 May's own instance starts at the end of the week and runs into Saturday.",
      },
    },
  },
  args: {
    defaultWeekStart: '2026-05-10',
    hourStart: 0,
    hourCount: 24,
    events: [
      {
        id: 'weekend-shift',
        title: 'Weekend shift',
        start: '2026-05-01T20:00:00',
        end: '2026-05-04T08:00:00',
        recurrenceDays: ['Fri'],
        color: 'violet',
      },
    ],
  },
}

export const LargeHourHeight: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A consumer `hourHeight` of 100 (#345): a 15-minute chip is 25px tall, two whole 12.5px lines, room for the title line and the start-time line under it. Chips under 30 minutes still put the time beside a title that fits whole with it; where it does not, the time takes the second line instead of wrapping away, whole or not at all: the narrow Standup / Sync overlays on Saturday hide a time wider than the chip rather than cut it. At the default `hourHeight` (56) a 15-minute chip is 14px, one line, as before.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 5,
    hourHeight: 100,
    events: [
      {
        id: 'lh1',
        title: 'Water the vegetable garden',
        start: '2026-05-04T08:30:00',
        end: '2026-05-04T08:45:00',
        color: 'green',
      },
      {
        id: 'lh2',
        title: 'Review the quarterly roadmap',
        start: '2026-05-05T09:00:00',
        end: '2026-05-05T09:20:00',
        color: 'blue',
        streak: 4,
      },
      {
        id: 'lh3',
        title: 'Call the plumber about the leak',
        start: '2026-05-06T10:00:00',
        end: '2026-05-06T10:25:00',
        color: 'violet',
        locked: true,
      },
      {
        id: 'lh4',
        title: 'Nap',
        start: '2026-05-07T11:00:00',
        end: '2026-05-07T11:15:00',
        color: 'teal',
      },
      {
        id: 'lh5',
        title: 'Lunch',
        start: '2026-05-08T12:00:00',
        end: '2026-05-08T13:00:00',
        color: 'amber',
      },
      {
        id: 'lh6',
        title: 'Standup',
        start: '2026-05-09T10:30:00',
        end: '2026-05-09T10:58:00',
        color: 'cyan',
      },
      {
        id: 'lh7',
        title: 'Sync',
        start: '2026-05-09T10:35:00',
        end: '2026-05-09T11:03:00',
        color: 'pink',
      },
    ],
  },
}

/** Five durations (minutes), one per weekday from Monday, each as a plain and as a full chip. */
const CHIP_HEIGHT_MINUTES = [15, 30, 45, 60, 90] as const
const CHIP_HEIGHT_EVENTS: readonly CalendarEvent[] = [
  ...CHIP_HEIGHT_MINUTES.flatMap((minutes, i): CalendarEvent[] => {
    const at = (hour: number, plus = 0): string =>
      new Date(2026, 4, 4 + i, hour, plus).toISOString()
    return [
      {
        id: `ch-plain-${minutes}`,
        title: 'Nap',
        start: at(8),
        end: at(8, minutes),
        location: 'Back yard',
        description: 'Bring the blanket from the hall and close the blinds before you lie down.',
        color: 'teal',
      },
      {
        id: `ch-full-${minutes}`,
        title: 'Review the quarterly roadmap with the team',
        start: at(10),
        end: at(10, minutes),
        location: 'Room 4',
        color: 'violet',
        locked: true,
        streak: 4,
      },
    ]
  }),
  {
    id: 'ch-under',
    title: 'Garden',
    start: '2026-05-09T08:00:00',
    end: '2026-05-09T09:30:00',
    location: 'Back yard',
    color: 'green',
  },
  {
    id: 'ch-over',
    title: 'Standup',
    start: '2026-05-09T08:30:00',
    end: '2026-05-09T09:00:00',
    color: 'cyan',
  },
]

/** Workouts from 30 minutes to 2 hours: the subtitle is drawn wherever its line fits. */
export const Subtitles: Story = {
  args: {
    defaultWeekStart: WEEK,
    hourStart: 7,
    hourCount: 5,
    events: [30, 45, 60, 90, 120].map((minutes, i) => ({
      id: `subtitle-${minutes}`,
      title: `Workout ${minutes}`,
      subtitle: `${i + 3} exercises, ${minutes} min, warm-up and stretch included`,
      start: new Date(2026, 4, 4 + i, 8).toISOString(),
      end: new Date(2026, 4, 4 + i, 8, minutes).toISOString(),
      location: minutes === 120 ? `https://example.com/${'longlink'.repeat(15)}` : 'Gym',
      streak: minutes === 120 ? 12 : undefined,
      color: 'teal',
    })),
  },
}

export const ChipHeights: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Events of 15, 30, 45, 60 and 90 minutes (Monday to Friday) at a compact `hourHeight` of 28. Each chip lays out by the height it is drawn at: a chip with no room for the title and the time on lines of their own puts them on one line, as a chip under 30 minutes does, and a location or description shows only where its whole line fits. A chip lower than one line of text (15 minutes under an `hourHeight` of 50) draws its title smaller instead of cutting it. Change `hourHeight` to see the lines come and go.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 4,
    hourHeight: 28,
    events: CHIP_HEIGHT_EVENTS,
  },
}

export const MultiDayContinuation: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A Mon 20:00 to Thu 08:00 Conference in the day view, on its middle day Tue 5 May (#381). The middle day is a strip down the left quarter of the column, named "Conference, continues all day"; its popover says "Continues all day" over the whole event\'s range, "Mon 4, 8:00 PM – Thu 7, 8:00 AM" (#427); the day\'s own events lay out beside it, and the rest of the column stays free for a drag-create, a touch hold-create, a press that clears the selection and a swipe. Step to Thu for the end part, which keeps the whole column, as the Monday start does. The grid keeps the 8am to 6pm `hourStart` / `hourCount` ask for: a middle day never grows the hour window (#424), so its strip is cut square at both edges of the window, as `fixedWindow` cuts.',
      },
    },
  },
  args: {
    dayCount: 1,
    defaultWeekStart: '2026-05-05',
    hourStart: 8,
    hourCount: 10,
    onEventCreate: () => {},
    onEventEdit: () => {},
    events: [
      {
        id: 'mdc1',
        title: 'Conference',
        start: '2026-05-04T20:00:00',
        end: '2026-05-07T08:00:00',
        color: 'violet',
      },
      {
        id: 'mdc2',
        title: 'Keynote',
        start: '2026-05-05T09:00:00',
        end: '2026-05-05T10:30:00',
        color: 'blue',
      },
      {
        id: 'mdc3',
        title: 'Lunch',
        start: '2026-05-05T12:00:00',
        end: '2026-05-05T13:00:00',
        color: 'green',
      },
    ],
  },
}

export const MultiDayFromMidnight: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A Hike from Mon 4 May 00:00 to Wed 6 May 08:00, in the day view of its first day (#425). A first day that starts at midnight covers the whole day, so it draws as a middle day does (#381): a strip down the left quarter named "Hike, continues all day", whose popover gives the whole range, and the rest of the column stays free to create in. It is the event itself, so its popover still edits and deletes it. Any timed event covering 00:00 to 24:00 draws the same way. The grid keeps the 8am to 6pm window asked for, the strip cut square to it.',
      },
    },
  },
  args: {
    dayCount: 1,
    defaultWeekStart: '2026-05-04',
    hourStart: 8,
    hourCount: 10,
    onEventCreate: () => {},
    onEventEdit: () => {},
    onEventDelete: () => {},
    events: [
      {
        id: 'mfm1',
        title: 'Hike',
        start: '2026-05-04T00:00:00',
        end: '2026-05-06T08:00:00',
        color: 'green',
      },
      {
        id: 'mfm2',
        title: 'Lunch',
        start: '2026-05-04T12:00:00',
        end: '2026-05-04T13:00:00',
        color: 'blue',
      },
    ],
  },
}

export const MultiDayContinuationNarrow: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Three multi-day events whose middle days meet on Tue 5 May, in the week view (#423, #465). Each continuation strip is held to 26px, so two strips' 24px target circles stay clear of each other, and the strip lane grows past the left quarter for them, up to half the column. At 1280px (columns about 171px) Tuesday's three and Wednesday's two strips each take their 26px. Where a day's strips can't each have it in half the column (two under 104px, three under 156px: a 500px viewport's 60px columns, a 390px phone's 43px) they draw as one \"N events continue\" strip instead (#430, #441): at 500px and 390px Tuesday's three and Wednesday's two do. Monday's and Thursday's lone strips stay strips at every width.",
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 10,
    onEventCreate: () => {},
    onEventEdit: () => {},
    events: [
      {
        id: 'mdn1',
        title: 'Conference',
        start: '2026-05-04T20:00:00',
        end: '2026-05-07T08:00:00',
        color: 'violet',
      },
      {
        id: 'mdn2',
        title: 'Retreat',
        start: '2026-05-04T18:00:00',
        end: '2026-05-08T09:00:00',
        color: 'blue',
      },
      {
        id: 'mdn3',
        title: 'Road trip',
        start: '2026-05-03T22:00:00',
        end: '2026-05-06T07:00:00',
        color: 'amber',
      },
      {
        id: 'mdn4',
        title: 'Lunch',
        start: '2026-05-05T12:00:00',
        end: '2026-05-05T13:00:00',
        color: 'green',
      },
    ],
  },
}

export const MultiDayContinuationMany: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Five multi-day events whose middle days meet on Tue 5 May, in the week view (#430). From four on, split strips would leave each a few px, so the day column draws one "5 events continue" strip in the strip lane, at the quarter a lone strip gets, grown to a 24px target where the column allows, up to half of it (19.5px drawn in a 390px phone column). It opens a list of the events as chips; each opens its usual popover. Wednesday has two middle days, drawn as a 26px strip each at 1280px; in a column under 104px, too narrow for both in half of it (a 500px or 390px viewport), they draw as one "2 events continue" strip too (#441, #465).',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 10,
    fixedWindow: true,
    onEventCreate: () => {},
    onEventEdit: () => {},
    events: [
      {
        id: 'mdm1',
        title: 'Conference',
        start: '2026-05-04T20:00:00',
        end: '2026-05-07T08:00:00',
        color: 'violet',
      },
      {
        id: 'mdm2',
        title: 'Retreat',
        start: '2026-05-04T18:00:00',
        end: '2026-05-08T09:00:00',
        color: 'blue',
      },
      {
        id: 'mdm3',
        title: 'Road trip',
        start: '2026-05-03T22:00:00',
        end: '2026-05-06T07:00:00',
        color: 'amber',
      },
      {
        id: 'mdm4',
        title: 'Festival',
        start: '2026-05-04T21:00:00',
        end: '2026-05-06T10:00:00',
        color: 'pink',
      },
      {
        id: 'mdm5',
        title: 'Hackathon',
        start: '2026-05-04T09:00:00',
        end: '2026-05-06T18:00:00',
        color: 'cyan',
      },
      {
        id: 'mdm6',
        title: 'Lunch',
        start: '2026-05-05T12:00:00',
        end: '2026-05-05T13:00:00',
        color: 'green',
      },
    ],
  },
}

export const MultiDayContinuationManyDays: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Multi-day events whose middle days meet on every day from Tue 5 to Sat 9 May (#430): five on Tuesday and Wednesday, four on Thursday to Saturday, so each of those columns draws one "N events continue" strip. Its list opens beside the strip where either side has room for it, else below it (#206), and stays inside a 390px phone. Hackathon (Tuesday and Wednesday) starts selected, so those two strips show the selection ring.',
      },
    },
  },
  args: {
    defaultWeekStart: WEEK,
    hourStart: 8,
    hourCount: 10,
    fixedWindow: true,
    onEventCreate: () => {},
    onEventEdit: () => {},
    defaultSelectedEventIds: ['mdd5'],
    events: [
      {
        id: 'mdd1',
        title: 'Conference',
        start: '2026-05-04T20:00:00',
        end: '2026-05-10T08:00:00',
        color: 'violet',
      },
      {
        id: 'mdd2',
        title: 'Retreat',
        start: '2026-05-04T18:00:00',
        end: '2026-05-10T09:00:00',
        color: 'blue',
      },
      {
        id: 'mdd3',
        title: 'Road trip',
        start: '2026-05-03T22:00:00',
        end: '2026-05-10T07:00:00',
        color: 'amber',
      },
      {
        id: 'mdd4',
        title: 'Festival',
        start: '2026-05-04T21:00:00',
        end: '2026-05-10T10:00:00',
        color: 'pink',
      },
      {
        id: 'mdd5',
        title: 'Hackathon',
        start: '2026-05-04T09:00:00',
        end: '2026-05-07T18:00:00',
        color: 'cyan',
      },
    ],
  },
}

/** Three events on Monday, so a deleted chip has a neighbour to hand focus to. */
const DELETE_FOCUS_EVENTS: readonly CalendarEvent[] = ['Standup', 'Review', 'Planning'].map(
  (title, i) => ({
    id: title,
    title,
    start: `2026-05-04T${String(9 + i * 2).padStart(2, '0')}:00:00`,
    end: `2026-05-04T${String(10 + i * 2).padStart(2, '0')}:00:00`,
  }),
)

type AppDeleteFlow = 'popover-button' | 'on-delete' | 'confirm-locked'

/**
 * An app that asks its own question before a delete. The calendar cannot see that dialog close, and
 * a controlled dialog with no trigger leaves focus on the page body, so the app places it.
 */
function AppDeleteDemo({ flow }: { readonly flow: AppDeleteFlow }): React.ReactElement {
  const locked = flow === 'confirm-locked'
  const [events, setEvents] = React.useState(() =>
    DELETE_FOCUS_EVENTS.map((event) => ({ ...event, locked })),
  )
  const [resyncToken, setResyncToken] = React.useState(0)
  const [asking, setAsking] = React.useState<CalendarEvent | null>(null)
  const answerRef = React.useRef<(ok: boolean) => void>(() => {})
  const calendarRef = React.useRef<HTMLDivElement>(null)

  // Only off the body: the calendar may have handed focus to a neighbouring chip already.
  function placeFocus(event: Event): void {
    event.preventDefault()
    if (document.activeElement === document.body) calendarRef.current?.focus()
  }

  function answer(ok: boolean): void {
    setAsking(null)
    if (flow === 'confirm-locked') {
      answerRef.current(ok)
      return
    }
    // The library dropped the chip already on `on-delete`: cancel re-seeds it.
    if (ok) setEvents((prev) => prev.filter((event) => event.id !== asking?.id))
    else setEvents((prev) => [...prev])
    setResyncToken((token) => token + 1)
  }

  return (
    <>
      <div ref={calendarRef} tabIndex={-1} aria-label="Calendar" role="group">
        <WeekCalendarView
          defaultWeekStart={WEEK}
          events={events}
          resyncToken={resyncToken}
          onEventDelete={
            flow === 'popover-button'
              ? undefined
              : flow === 'on-delete'
                ? setAsking
                : (deleted) => setEvents((prev) => prev.filter((event) => event.id !== deleted.id))
          }
          renderEventPopover={
            flow === 'popover-button'
              ? (event) => <Button onClick={() => setAsking(event)}>Delete in app</Button>
              : undefined
          }
          confirmLockedChange={
            locked
              ? ({ events: asked }) =>
                  new Promise<boolean>((resolve) => {
                    answerRef.current = resolve
                    setAsking(asked[0]!)
                  })
              : undefined
          }
        />
      </div>
      <AlertDialog open={asking !== null} onOpenChange={(open) => !open && answer(false)}>
        <AlertDialogContent onCloseAutoFocus={placeFocus}>
          <AlertDialogTitle>Delete {asking?.title}?</AlertDialogTitle>
          <AlertDialogDescription>The app asks first.</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={() => answer(true)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export const AppDeleteButtonDialog: Story = {
  render: () => <AppDeleteDemo flow="popover-button" />,
}

export const AppDialogOnDelete: Story = {
  render: () => <AppDeleteDemo flow="on-delete" />,
}

export const AsyncConfirmLockedDialog: Story = {
  render: () => <AppDeleteDemo flow="confirm-locked" />,
}
