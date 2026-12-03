import * as React from 'react'

/** How often a mounted relative age refreshes. */
export const AGE_TICK_MS = 1000

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
/** Ages under this read as "now". */
const NOW_MS = 10 * SECOND_MS

const units = [
  { ms: DAY_MS, suffix: 'd' },
  { ms: HOUR_MS, suffix: 'h' },
  { ms: MINUTE_MS, suffix: 'm' },
  { ms: SECOND_MS, suffix: 's' },
] as const

/** The largest unit that fits; callers handle ages under `NOW_MS`, so seconds always fit. */
function unitFor(ageMs: number): (typeof units)[number] {
  return units.find(({ ms }) => ageMs >= ms)!
}

/** Floors an age to the unit it is displayed in: equal buckets always format the same. */
export function bucketAge(ageMs: number): number {
  if (ageMs < NOW_MS) return 0
  const { ms } = unitFor(ageMs)
  return Math.floor(ageMs / ms) * ms
}

/** Formats an age in ms compactly (`3m`); a negative age (clock skew) reads as `now`. */
export function formatRelativeAge(ageMs: number): string {
  if (ageMs < NOW_MS) return 'now'
  const unit = unitFor(ageMs)
  return `${Math.floor(ageMs / unit.ms)}${unit.suffix}`
}

/*
 * One shared clock for every mounted age. `now` is only read from the clock in `subscribe`
 * and on the interval, never during render: the server snapshot is `null`, and a client
 * render before the first subscription also sees `null` until the subscription fills it.
 */
let now: number | null = null
let timer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

function tick(): void {
  now = Date.now()
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    tick()
    timer = setInterval(tick, AGE_TICK_MS)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      now = null
    }
  }
}

function getServerSnapshot(): null {
  return null
}

/** Compact age of `timeMs` (epoch ms), refreshed every `AGE_TICK_MS`; `null` until mounted. */
export function useRelativeAge(timeMs: number | null): string | null {
  const bucket = React.useSyncExternalStore(
    subscribe,
    () => (now === null || timeMs === null ? null : bucketAge(now - timeMs)),
    getServerSnapshot,
  )
  return bucket === null ? null : formatRelativeAge(bucket)
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

/** The viewer's local clock time of `timeMs`, e.g. `at 2:03 PM`, dated when not `nowMs`'s day. */
export function formatSpokenTime(timeMs: number, nowMs: number): string {
  const at = new Date(timeMs)
  const today = new Date(nowMs)
  const sameDay =
    at.getFullYear() === today.getFullYear() &&
    at.getMonth() === today.getMonth() &&
    at.getDate() === today.getDate()
  return sameDay ? `at ${timeFormat.format(at)}` : `on ${dateTimeFormat.format(at)}`
}

/**
 * The spoken form of `timeMs` for screen readers, fixed once known: unlike the relative age
 * it never changes after mount, so a live region never re-announces it. `null` on the server
 * (local time depends on the viewer's timezone) and until the shared clock has a reading.
 */
export function useSpokenTime(timeMs: number | null): string | null {
  const frozen = React.useRef<{ readonly timeMs: number; readonly text: string } | null>(null)
  return React.useSyncExternalStore(
    subscribe,
    () => {
      if (timeMs === null) return null
      if (frozen.current?.timeMs === timeMs) return frozen.current.text
      if (now === null) return null
      frozen.current = { timeMs, text: formatSpokenTime(timeMs, now) }
      return frozen.current.text
    },
    getServerSnapshot,
  )
}
