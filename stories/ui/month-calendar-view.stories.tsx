import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { MonthCalendarView } from '@/components/ui/month-calendar-view'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { Button } from '@/components/ui/button'

const meta: Meta<typeof MonthCalendarView> = {
  title: 'Data/MonthCalendarView',
  component: MonthCalendarView,
  argTypes: {
    use24h: { control: 'boolean' },
    weekStartsOn: { control: 'inline-radio', options: [0, 1] },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Controlled month grid: the app owns the title, prev/next and view switcher and passes `date`. Fixtures are built from local `Date` parts so the grid is stable in any timezone (Playwright pins America/New_York).',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof MonthCalendarView>

const DATE = new Date(2026, 4, 15)

function at(day: number, hour: number, minutes = 0, spanHours = 1): [string, string] {
  return [
    new Date(2026, 4, day, hour, minutes).toISOString(),
    new Date(2026, 4, day, hour + spanHours, minutes).toISOString(),
  ]
}

function event(
  id: string,
  title: string,
  day: number,
  hour: number,
  extra?: Partial<CalendarEvent>,
): CalendarEvent {
  const [start, end] = at(day, hour)
  return { id, title, start, end, ...extra }
}

const EVENTS: readonly CalendarEvent[] = [
  event('1', 'Team standup', 5, 9, { color: 'blue' }),
  event('2', 'Design review', 5, 14, { color: 'violet' }),
  event('3', 'Dentist', 12, 10, { color: 'rose' }),
  {
    id: '4',
    title: 'Offsite',
    start: new Date(2026, 4, 19).toISOString(),
    end: new Date(2026, 4, 22).toISOString(),
    allDay: true,
    color: 'green',
  },
  event('5', 'Release', 28, 16, { color: 'amber' }),
]

export const Default: Story = {
  args: { date: DATE, events: EVENTS },
}

const CROWDED: readonly CalendarEvent[] = [
  ...EVENTS,
  event('c1', 'Breakfast', 14, 8, { color: 'orange' }),
  event('c2', 'Sync', 14, 10, { color: 'blue' }),
  event('c3', 'Lunch', 14, 12, { color: 'teal' }),
  event('c4', 'Workshop', 14, 14, { color: 'indigo' }),
  event('c5', 'Retro', 14, 16, { color: 'fuchsia' }),
]

export const ManyEvents: Story = {
  args: { date: DATE, events: CROWDED, weekStartsOn: 1 },
}

function WithSelectionDemo(): React.JSX.Element {
  const [events, setEvents] = React.useState<readonly CalendarEvent[]>(EVENTS)
  return (
    <MonthCalendarView
      date={DATE}
      events={events}
      defaultSelectedEventIds={['1', '2']}
      onEventMove={(moved) => setEvents((prev) => prev.map((e) => (e.id === moved.id ? moved : e)))}
      onEventDelete={(gone) => setEvents((prev) => prev.filter((e) => e.id !== gone.id))}
      selectionToolbar={(ctx) => (
        <>
          <span className="self-center text-sm text-foreground">
            {ctx.selectedEvents.length} selected
          </span>
          <Button size="sm" variant="outline" onClick={() => ctx.moveByDays(-1)}>
            Move back a day
          </Button>
          <Button size="sm" variant="outline" onClick={() => ctx.moveByDays(1)}>
            Move forward a day
          </Button>
          <Button size="sm" variant="destructive" onClick={ctx.deleteSelected}>
            Delete
          </Button>
          <Button size="sm" variant="ghost" onClick={ctx.clear}>
            Clear
          </Button>
        </>
      )}
    />
  )
}

export const WithSelection: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Two events start selected. Ctrl/Cmd+click or a 500 ms touch hold toggles a pill; Escape or a click on empty cell space clears.',
      },
    },
  },
  render: () => <WithSelectionDemo />,
}

export const Phone: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A 375px column: cells shrink (`min-w-0`), pills truncate and drop the time prefix visually (it stays in the accessible name).',
      },
    },
  },
  render: () => (
    <div className="w-[375px] max-w-full">
      <MonthCalendarView date={DATE} events={CROWDED} />
    </div>
  ),
}

// #277: arbitrary per-event colours (`colorHex`) on month pills, light and dark.
const CUSTOM_COLOR_EVENTS: readonly CalendarEvent[] = [
  event('cc1', 'Sunrise run', 4, 7, { colorHex: '#F6BF26' }),
  event('cc2', 'Vendor call', 5, 11, { colorHex: '#039BE5' }),
  event('cc3', 'Garden club', 6, 9, { colorHex: '#33B679' }),
  event('cc4', 'Fixed review', 7, 13, { colorHex: '#7986CB', locked: true }),
  event('cc5', 'Pottery class', 8, 10, { colorHex: '#E67C73' }),
  event('cc6', 'Quick check-in', 11, 14, { colorHex: '#616161' }),
  event('cc7', 'Blank canvas', 12, 9, { colorHex: '#FFFFFF' }),
  event('cc8', 'Night shift handover', 13, 11, { colorHex: '#000000' }),
  event('cc9', 'Shorthand hex', 14, 9, { colorHex: '#0af' }),
  event('cc10', 'Invalid hex falls back', 15, 11, { color: 'violet', colorHex: 'teal' }),
  {
    id: 'cc-ad1',
    title: 'Offsite',
    start: new Date(2026, 4, 19).toISOString(),
    end: new Date(2026, 4, 20).toISOString(),
    allDay: true,
    colorHex: '#F6BF26',
  },
]

export const CustomColors: Story = {
  parameters: {
    docs: {
      description: {
        story:
          '`colorHex` paints a pill in any `#rgb` / `#rrggbb` colour, winning over `color`. Only the background is needed: the text is black or white, whichever has the higher contrast, so it always reaches 4.5:1, and the focus ring is drawn inset in that text colour. An invalid value falls back to `color`.',
      },
    },
  },
  args: { date: DATE, events: CUSTOM_COLOR_EVENTS },
}
