import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CalendarEventChip } from './calendar-event-chip'
import type { CalendarEvent, CalendarEventChipProps } from './calendar-event-chip'

// #327: the resting lock's fine-pointer step-aside (`CLUSTER_ROOM[n].lockStepAside`) is pinned for
// every cluster size a chip without `onToggleLock` can reach, not only the 2-button room the #275
// e2e exercises. Class-level, since happy-dom has no hover or media queries.
//
// A locked chip with the lock wired uses `lockHide` instead (no step-aside), so a 4-button cluster
// (edit, delete, complete and lock) has no resting lock that steps aside: sizes 1 to 3 are the
// whole reachable set here.

const event: CalendarEvent = {
  id: 'p',
  title: 'Pin check',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T09:30:00',
  locked: true,
  completable: true,
}

const style: React.CSSProperties = {
  position: 'absolute',
  top: '10%',
  height: '10%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}

const SCOPE = 'sm:[@media(pointer:fine)]:'
const HIDE_TOKEN = /(^|:)group-(hover|focus-within):hidden$/
const UNSCOPED_HIDE = /^sm:group-(hover|focus-within):hidden$/

const handlers = {
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onToggleComplete: vi.fn(),
}

/** Handlers per cluster button count, never including `onToggleLock`. */
const CASES: readonly (readonly [number, Partial<CalendarEventChipProps>])[] = [
  [1, { onEdit: handlers.onEdit }],
  [2, { onEdit: handlers.onEdit, onDelete: handlers.onDelete }],
  [3, handlers],
]

describe('locked chip resting lock steps aside only for a fine pointer (#327)', () => {
  it.each(CASES)(
    '%i cluster button(s): every hover / focus hide is pointer:fine-scoped',
    (_n, props) => {
      const { container } = render(<CalendarEventChip event={event} style={style} {...props} />)
      const lock = container.querySelector('span[aria-hidden="true"].pointer-events-none')!
      const tokens = Array.from(lock.classList)
      const hides = tokens.filter((token) => HIDE_TOKEN.test(token))

      expect(hides.length).toBeGreaterThan(0)
      for (const token of hides) expect(token.startsWith(SCOPE)).toBe(true)
      expect(tokens.filter((token) => UNSCOPED_HIDE.test(token))).toEqual([])
    },
  )
})
