import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useEventSelection } from './selection'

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
