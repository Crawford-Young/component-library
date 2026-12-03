import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AGE_TICK_MS, bucketAge, formatRelativeAge, useRelativeAge } from './relative-age'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('formatRelativeAge', () => {
  it.each([
    [0, 'now', 'just now'],
    [9 * SECOND, 'now', 'just now'],
    [10 * SECOND, '10s', '10 seconds ago'],
    [59 * SECOND, '59s', '59 seconds ago'],
    [MINUTE, '1m', '1 minute ago'],
    [3 * MINUTE + 59 * SECOND, '3m', '3 minutes ago'],
    [HOUR, '1h', '1 hour ago'],
    [23 * HOUR + 59 * MINUTE, '23h', '23 hours ago'],
    [DAY, '1d', '1 day ago'],
    [12 * DAY, '12d', '12 days ago'],
  ])('formats %i ms as %s / %s', (ageMs, short, long) => {
    expect(formatRelativeAge(ageMs)).toEqual({ short, long })
  })

  it('treats a future timestamp (clock skew) as just now', () => {
    expect(formatRelativeAge(-5 * MINUTE)).toEqual({ short: 'now', long: 'just now' })
  })
})

describe('bucketAge', () => {
  it('floors an age to the unit it is displayed in, so equal text means equal buckets', () => {
    expect(bucketAge(-1)).toBe(0)
    expect(bucketAge(9 * SECOND)).toBe(0)
    expect(bucketAge(12 * SECOND + 400)).toBe(12 * SECOND)
    expect(bucketAge(3 * MINUTE + 20 * SECOND)).toBe(3 * MINUTE)
    expect(bucketAge(2 * HOUR + 5 * MINUTE)).toBe(2 * HOUR)
    expect(bucketAge(3 * DAY + 5 * HOUR)).toBe(3 * DAY)
  })
})

function Age({ at }: { readonly at: number | null }): React.JSX.Element {
  const age = useRelativeAge(at)
  return <span data-testid="age">{age === null ? 'pending' : age.short}</span>
}

const T0 = new Date('2026-12-03T12:00:00Z').getTime()

describe('useRelativeAge', () => {
  beforeEach(() => {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(T0)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders a stable placeholder on the server, never reading the clock', () => {
    const spy = vi.spyOn(Date, 'now')
    const markup = renderToString(<Age at={T0 - 3 * MINUTE} />)
    expect(markup).toContain('pending')
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('fills in the age on the client once mounted', () => {
    render(<Age at={T0 - 3 * MINUTE} />)
    expect(screen.getByTestId('age')).toHaveTextContent('3m')
  })

  it('refreshes the age on the tick interval', () => {
    render(<Age at={T0 - 50 * SECOND} />)
    expect(screen.getByTestId('age')).toHaveTextContent('50s')
    act(() => {
      vi.advanceTimersByTime(15 * AGE_TICK_MS)
    })
    expect(screen.getByTestId('age')).toHaveTextContent('1m')
  })

  it('shares one interval across every mounted age and stops it when the last unmounts', () => {
    const setSpy = vi.spyOn(globalThis, 'setInterval')
    const clearSpy = vi.spyOn(globalThis, 'clearInterval')
    const first = render(<Age at={T0} />)
    const second = render(<Age at={T0 - HOUR} />)
    expect(setSpy).toHaveBeenCalledTimes(1)
    first.unmount()
    expect(clearSpy).not.toHaveBeenCalled()
    second.unmount()
    expect(clearSpy).toHaveBeenCalledTimes(1)
    setSpy.mockRestore()
    clearSpy.mockRestore()
  })

  it('reads a fresh clock when a new age mounts after the ticker stopped', () => {
    const first = render(<Age at={T0 - 10 * SECOND} />)
    first.unmount()
    vi.setSystemTime(T0 + 5 * MINUTE)
    render(<Age at={T0} />)
    expect(screen.getByTestId('age')).toHaveTextContent('5m')
  })

  it('returns null for an unknown time', () => {
    render(<Age at={null} />)
    expect(screen.getByTestId('age')).toHaveTextContent('pending')
  })
})
