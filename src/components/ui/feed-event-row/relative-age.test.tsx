import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AGE_TICK_MS,
  bucketAge,
  formatRelativeAge,
  formatSpokenTime,
  useRelativeAge,
  useSpokenTime,
} from './relative-age'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('formatRelativeAge', () => {
  it.each([
    [0, 'now'],
    [9 * SECOND, 'now'],
    [10 * SECOND, '10s'],
    [59 * SECOND, '59s'],
    [MINUTE, '1m'],
    [3 * MINUTE + 59 * SECOND, '3m'],
    [HOUR, '1h'],
    [23 * HOUR + 59 * MINUTE, '23h'],
    [DAY, '1d'],
    [12 * DAY, '12d'],
  ])('formats %i ms as %s', (ageMs, short) => {
    expect(formatRelativeAge(ageMs)).toBe(short)
  })

  it('treats a future timestamp (clock skew) as now', () => {
    expect(formatRelativeAge(-5 * MINUTE)).toBe('now')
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
  return <span data-testid="age">{age ?? 'pending'}</span>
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

describe('formatSpokenTime', () => {
  const now = new Date(2026, 11, 3, 14, 5).getTime()

  it('says the local clock time for an event earlier the same local day', () => {
    expect(formatSpokenTime(new Date(2026, 11, 3, 14, 3).getTime(), now)).toMatch(/^at 2:03\sPM$/)
  })

  it('adds the date for an event on an earlier local day', () => {
    expect(formatSpokenTime(new Date(2026, 11, 1, 14, 3).getTime(), now)).toMatch(
      /^on Dec 1, 2:03\sPM$/,
    )
  })
})

function Spoken({ at }: { readonly at: number | null }): React.JSX.Element {
  const spoken = useSpokenTime(at)
  return <span data-testid="spoken">{spoken ?? 'pending'}</span>
}

describe('useSpokenTime', () => {
  const MOUNT = new Date(2026, 11, 3, 23, 58)
  const EVENT = new Date(2026, 11, 3, 23, 57).getTime()

  beforeEach(() => {
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(MOUNT)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders nothing on the server, never reading the clock', () => {
    const spy = vi.spyOn(Date, 'now')
    expect(renderToString(<Spoken at={EVENT} />)).toContain('pending')
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('fills in the spoken time on the client', () => {
    render(<Spoken at={EVENT} />)
    expect(screen.getByTestId('spoken')).toHaveTextContent(/^at 11:57\sPM$/)
  })

  it('never changes after mount, even when the clock crosses midnight', () => {
    render(<Spoken at={EVENT} />)
    act(() => {
      vi.advanceTimersByTime(5 * MINUTE)
    })
    expect(screen.getByTestId('spoken')).toHaveTextContent(/^at 11:57\sPM$/)
  })

  it('recomputes only when the timestamp itself changes', () => {
    const { rerender } = render(<Spoken at={EVENT} />)
    rerender(<Spoken at={new Date(2026, 11, 3, 9, 30).getTime()} />)
    expect(screen.getByTestId('spoken')).toHaveTextContent(/^at 9:30\sAM$/)
  })

  it('returns null for an unknown time', () => {
    render(<Spoken at={null} />)
    expect(screen.getByTestId('spoken')).toHaveTextContent('pending')
  })
})
