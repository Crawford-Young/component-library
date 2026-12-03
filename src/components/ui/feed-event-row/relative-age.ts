import * as React from 'react'

/** How often a mounted relative age refreshes. */
export const AGE_TICK_MS = 1000

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
/** Ages under this read as "now". */
const NOW_MS = 10 * SECOND_MS

export interface RelativeAge {
  /** Compact visible form, e.g. `3m`. */
  readonly short: string
  /** Spoken form, e.g. `3 minutes ago`. */
  readonly long: string
}

const units = [
  { ms: DAY_MS, short: 'd', long: 'day' },
  { ms: HOUR_MS, short: 'h', long: 'hour' },
  { ms: MINUTE_MS, short: 'm', long: 'minute' },
  { ms: SECOND_MS, short: 's', long: 'second' },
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

/** Formats an age in ms; a negative age (clock skew) reads as now. */
export function formatRelativeAge(ageMs: number): RelativeAge {
  if (ageMs < NOW_MS) return { short: 'now', long: 'just now' }
  const unit = unitFor(ageMs)
  const n = Math.floor(ageMs / unit.ms)
  return { short: `${n}${unit.short}`, long: `${n} ${unit.long}${n === 1 ? '' : 's'} ago` }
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

/** Relative age of `timeMs` (epoch ms), refreshed every `AGE_TICK_MS`; `null` until mounted. */
export function useRelativeAge(timeMs: number | null): RelativeAge | null {
  const bucket = React.useSyncExternalStore(
    subscribe,
    () => (now === null || timeMs === null ? null : bucketAge(now - timeMs)),
    getServerSnapshot,
  )
  return bucket === null ? null : formatRelativeAge(bucket)
}
