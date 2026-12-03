import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { LiveFeed } from '@/components/ui/live-feed'

interface ChatMessage {
  readonly id: number
  readonly user: string
  readonly text: string
}

const users = ['ada_l', 'grace_h', 'linus_t', 'margaret_h', 'alan_t', 'katherine_j'] as const
const lines = [
  'that clutch was unreal',
  'gg',
  'what keybinds are you on?',
  'first time catching the stream live, hi all',
  'the new overlay looks clean',
  'can we get a replay of that last round, I missed the start because the stream buffered',
  'LUL',
  'hydrate check',
] as const

function message(id: number): ChatMessage {
  return { id, user: users[id % users.length], text: lines[(id * 3) % lines.length] }
}

function messages(count: number): readonly ChatMessage[] {
  return Array.from({ length: count }, (_, i) => message(i))
}

/** Appends one message per `intervalMs`, keeping the last `cap` (a chat panel's backlog). */
function useChatStream(initial: number, intervalMs: number, cap: number): readonly ChatMessage[] {
  const [items, setItems] = React.useState(() => messages(initial))
  React.useEffect(() => {
    const id = setInterval(() => {
      setItems((prev) => [...prev, message(prev[prev.length - 1]!.id + 1)].slice(-cap))
    }, intervalMs)
    return () => clearInterval(id)
  }, [intervalMs, cap])
  return items
}

function ChatLines({ items }: { readonly items: readonly ChatMessage[] }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((m) => (
        <li key={m.id} className="text-sm text-foreground [overflow-wrap:anywhere]">
          <span className="font-semibold">{m.user}</span>: {m.text}
        </li>
      ))}
    </ol>
  )
}

const frame = 'h-80 w-80 rounded-md border border-border bg-surface'

const meta: Meta<typeof LiveFeed> = {
  title: 'Display/LiveFeed',
  component: LiveFeed,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A scrolling log of live items (chat, events), newest at the bottom. While the viewer is at the end it follows new items, jumping to each (never a smooth scroll, which could swallow a scroll-up by the viewer mid-animation). Scrolling up stops following and shows a "Back to live" pill (`backToLiveLabel`, `size="touch"` for a 96px target) that scrolls back to the end (smoothly, or instantly under `prefers-reduced-motion`), resumes following and moves focus to the log. New items are announced politely (`role="log"`, `aria-relevant="additions"`); changes inside an item, such as a ticking age, are not re-announced; name the log with `aria-label` / `aria-labelledby` (default "Live feed"). `ref`, `className` and other props go on the frame, so size it there; `viewportProps` go on the scrolling log (`className` merged, e.g. padding; `onScroll` composed with the follow tracking). `onFollowChange` reports following on/off, e.g. to count unread items into the pill label. Short content sits at the bottom, like a chat.',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof LiveFeed>

export const Default: Story = {
  render: () => (
    <LiveFeed aria-label="Chat" className={frame} viewportProps={{ className: 'p-3' }}>
      <ChatLines items={messages(40)} />
    </LiveFeed>
  ),
}

function StreamingDemo({ size }: { readonly size?: 'default' | 'touch' }) {
  const items = useChatStream(30, 700, 200)
  return (
    <LiveFeed
      aria-label="Chat"
      size={size}
      className={
        size === 'touch' ? 'h-[28rem] w-96 rounded-md border border-border bg-surface' : frame
      }
      viewportProps={{ className: 'p-3' }}
    >
      <ChatLines items={items} />
    </LiveFeed>
  )
}

export const Streaming: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Appends a message every 700ms and keeps the last 200. Scroll up to stop following: new messages keep arriving below without moving the view, and the pill brings you back.',
      },
    },
  },
  render: () => <StreamingDemo />,
}

export const Touch: Story = {
  parameters: {
    docs: {
      description: {
        story: '`size="touch"`: the "Back to live" pill is a 96px `Button size="touch"`.',
      },
    },
  },
  render: () => <StreamingDemo size="touch" />,
}

export const ShortContent: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Fewer items than fit sit at the bottom; nothing scrolls, so it never stops following.',
      },
    },
  },
  render: () => (
    <LiveFeed aria-label="Chat" className={frame} viewportProps={{ className: 'p-3' }}>
      <ChatLines items={messages(3)} />
    </LiveFeed>
  ),
}
