import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Gem, Gift, Heart, Star, Users, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FeedEventRow } from '@/components/ui/feed-event-row'
import { LiveFeed } from '@/components/ui/live-feed'

type Kind = 'follow' | 'sub' | 'gift' | 'raid' | 'cheer'

interface FeedEvent {
  readonly id: number
  readonly kind: Kind
  readonly name: string
  readonly detail: string
  /** Seconds before the story mounted. */
  readonly agoS: number
}

const icons: Record<Kind, LucideIcon> = {
  follow: Heart,
  sub: Star,
  gift: Gift,
  raid: Users,
  cheer: Gem,
}

const events: readonly FeedEvent[] = [
  { id: 1, kind: 'raid', name: 'grace_h', detail: 'raided with 42 viewers', agoS: 5 },
  { id: 2, kind: 'cheer', name: 'linus_t', detail: 'cheered 500 bits', agoS: 48 },
  { id: 3, kind: 'gift', name: 'margaret_h', detail: 'gifted 5 subs', agoS: 4 * 60 },
  { id: 4, kind: 'sub', name: 'ada_l', detail: 'subscribed (Tier 1, 7 months)', agoS: 3 * 3600 },
  { id: 5, kind: 'follow', name: 'alan_t', detail: 'followed', agoS: 2 * 86_400 },
]

function KindIcon({ kind }: { readonly kind: Kind }) {
  const Icon = icons[kind]
  return <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
}

/** The story's mount time, read once outside render so ages are stable per mount. */
function useMountedAt(): number {
  const [at] = React.useState(() => Date.now())
  return at
}

const meta: Meta<typeof FeedEventRow> = {
  title: 'Display/FeedEventRow',
  component: FeedEventRow,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'One discrete event in a feed: kind `icon`, `name`, `detail`, and a relative age from `timestamp` (a `Date` or ISO string) in a `<time dateTime>`. The compact age (`3m`) refreshes every second from one shared clock and is `aria-hidden`; screen readers get the fixed local time instead ("at 2:03 PM"), so a live region never re-announces it. Both are filled in on the client only, so a server render stays stable. Built on `ListRow`: `ref`, `className`, `action`, `asChild` (the button/link becomes the hit area, named by name, detail and age) and `size="touch"` (96px rows) work the same. Mark the icon `aria-hidden` when the detail already says what happened. Wrap rows in `ul`/`li`, or stream them into a `LiveFeed`.',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof FeedEventRow>

function EventList({ size }: { readonly size?: 'default' | 'touch' }) {
  const at = useMountedAt()
  return (
    <ul aria-label="Events" className={size === 'touch' ? 'w-[28rem]' : 'w-80'}>
      {events.map((e) => (
        <li key={e.id}>
          <FeedEventRow
            size={size}
            icon={<KindIcon kind={e.kind} />}
            name={e.name}
            detail={e.detail}
            timestamp={new Date(at - e.agoS * 1000)}
          />
        </li>
      ))}
    </ul>
  )
}

export const Default: Story = {
  render: () => <EventList />,
}

export const Touch: Story = {
  parameters: {
    docs: {
      description: { story: '`size="touch"`: 96px rows, larger type and 32px icons.' },
    },
  },
  render: () => <EventList size="touch" />,
}

export const Interactive: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Each row is a `<button>` (via `asChild`) with an `xs` `Button` action beside it. The row button is named by name, detail and the local time.',
      },
    },
  },
  render: function Interactive() {
    const at = useMountedAt()
    return (
      <ul aria-label="Events" className="w-96">
        {events.slice(0, 3).map((e) => (
          <li key={e.id}>
            <FeedEventRow
              asChild
              icon={<KindIcon kind={e.kind} />}
              name={e.name}
              detail={e.detail}
              timestamp={new Date(at - e.agoS * 1000)}
              action={
                <Button size="xs" variant="outline">
                  Shout out
                </Button>
              }
            >
              <button type="button" />
            </FeedEventRow>
          </li>
        ))}
      </ul>
    )
  },
}

interface StreamedEvent extends FeedEvent {
  readonly at: number
}

export const EventsPanel: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A stream deck Events panel: rows streamed into a `LiveFeed` every 2.5s. Ages tick from "now" upwards.',
      },
    },
  },
  render: function EventsPanel() {
    const [items, setItems] = React.useState<readonly StreamedEvent[]>(() => {
      const now = Date.now()
      return [...events].reverse().map((e) => ({ ...e, at: now - e.agoS * 1000 }))
    })
    React.useEffect(() => {
      const id = setInterval(() => {
        setItems((prev) => {
          const next = prev.length + 1
          const template = events[next % events.length]!
          return [...prev, { ...template, id: next, agoS: 0, at: Date.now() }].slice(-100)
        })
      }, 2500)
      return () => clearInterval(id)
    }, [])
    return (
      <LiveFeed
        aria-label="Events"
        className="h-80 w-96 rounded-md border border-border bg-surface"
        viewportProps={{ className: 'p-1' }}
      >
        <ul className="m-0 list-none p-0">
          {items.map((e) => (
            <li key={e.id}>
              <FeedEventRow
                icon={<KindIcon kind={e.kind} />}
                name={e.name}
                detail={e.detail}
                timestamp={new Date(e.at)}
              />
            </li>
          ))}
        </ul>
      </LiveFeed>
    )
  },
}
