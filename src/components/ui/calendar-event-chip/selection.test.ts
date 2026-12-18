import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { CalendarEvent } from './calendar-event-chip'
import { gateLockedChange, useEventSelection } from './selection'

const free: CalendarEvent = { id: 'f', title: 'Free', start: 's', end: 'e' }
const fixed: CalendarEvent = { ...free, id: 'x', title: 'Fixed', locked: true }

afterEach(() => {
  vi.useRealTimers()
})

describe('gateLockedChange', () => {
  it('applies every event without asking when none is locked', () => {
    const confirm = vi.fn(() => false)
    const apply = vi.fn()
    gateLockedChange(confirm, 'move', [free], apply)
    expect(confirm).not.toHaveBeenCalled()
    expect(apply).toHaveBeenCalledExactlyOnceWith([free])
  })

  it('skips locked events when no confirm is given', () => {
    const apply = vi.fn()
    gateLockedChange(undefined, 'delete', [free, fixed], apply)
    expect(apply).toHaveBeenCalledExactlyOnceWith([free])
  })

  it('asks with only the locked events and applies all on true', () => {
    const confirm = vi.fn(() => true)
    const apply = vi.fn()
    gateLockedChange(confirm, 'edit', [free, fixed], apply)
    expect(confirm).toHaveBeenCalledExactlyOnceWith({ action: 'edit', events: [fixed] })
    expect(apply).toHaveBeenCalledExactlyOnceWith([free, fixed])
  })

  it('applies only the unlocked events on false', () => {
    const apply = vi.fn()
    gateLockedChange(() => false, 'move', [fixed, free], apply)
    expect(apply).toHaveBeenCalledExactlyOnceWith([free])
  })

  it('waits for an async answer before applying', async () => {
    let resolve: (ok: boolean) => void = () => {}
    const apply = vi.fn()
    gateLockedChange(
      () =>
        new Promise<boolean>((r) => {
          resolve = r
        }),
      'move',
      [free, fixed],
      apply,
    )
    expect(apply).not.toHaveBeenCalled()
    resolve(true)
    await Promise.resolve()
    expect(apply).toHaveBeenCalledExactlyOnceWith([free, fixed])
  })

  it('treats a rejected async answer as false', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const apply = vi.fn()
    gateLockedChange(() => Promise.reject(new Error('closed')), 'delete', [free, fixed], apply)
    await Promise.resolve()
    await Promise.resolve()
    expect(apply).toHaveBeenCalledExactlyOnceWith([free])
    expect(() => vi.runAllTimers()).toThrow('closed')
  })
})

describe('gateLockedChange error reporting', () => {
  it('rethrows a throwing confirm asynchronously and still applies the unlocked events', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const apply = vi.fn()
    const boom = new Error('confirm blew up')
    gateLockedChange(
      () => {
        throw boom
      },
      'move',
      [free, fixed],
      apply,
    )
    expect(apply).toHaveBeenCalledExactlyOnceWith([free])
    expect(() => vi.runAllTimers()).toThrow(boom)
  })

  it('rethrows a rejected confirm asynchronously', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const apply = vi.fn()
    const boom = new Error('rejected')
    gateLockedChange(() => Promise.reject(boom), 'delete', [free, fixed], apply)
    await Promise.resolve()
    await Promise.resolve()
    expect(apply).toHaveBeenCalledExactlyOnceWith([free])
    expect(() => vi.runAllTimers()).toThrow(boom)
  })
})

describe('useEventSelection', () => {
  it('starts empty and toggles ids in and out (uncontrolled)', () => {
    const onChange = vi.fn()
    const { result } = renderHook(() => useEventSelection({ onChange }))
    expect(result.current.ids).toEqual([])
    act(() => result.current.toggle('a'))
    act(() => result.current.toggle('b'))
    expect(result.current.ids).toEqual(['a', 'b'])
    expect(result.current.isSelected('a')).toBe(true)
    act(() => result.current.toggle('a'))
    expect(result.current.ids).toEqual(['b'])
    expect(onChange).toHaveBeenLastCalledWith(['b'])
  })

  it('seeds from defaultSelectedIds and clears', () => {
    const onChange = vi.fn()
    const { result } = renderHook(() => useEventSelection({ defaultSelectedIds: ['x'], onChange }))
    expect(result.current.ids).toEqual(['x'])
    act(() => result.current.clear())
    expect(result.current.ids).toEqual([])
    expect(onChange).toHaveBeenCalledTimes(1)
    act(() => result.current.clear())
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('set replaces the selection', () => {
    const { result } = renderHook(() => useEventSelection({}))
    act(() => result.current.set(['p', 'q']))
    expect(result.current.ids).toEqual(['p', 'q'])
  })

  it('controlled: reflects selectedIds and only reports changes', () => {
    const onChange = vi.fn()
    const { result, rerender } = renderHook(
      (p: { ids: readonly string[] }) => useEventSelection({ selectedIds: p.ids, onChange }),
      { initialProps: { ids: ['a'] } },
    )
    act(() => result.current.toggle('b'))
    expect(onChange).toHaveBeenCalledWith(['a', 'b'])
    expect(result.current.ids).toEqual(['a'])
    rerender({ ids: ['a', 'b'] })
    expect(result.current.isSelected('b')).toBe(true)
  })
})
