import { act, fireEvent, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { usePointerModality } from './use-pointer-modality'

describe('usePointerModality', () => {
  it('follows the last press: pointer or key', () => {
    const { result } = renderHook(() => usePointerModality())
    expect(result.current).toBe(false)
    act(() => void fireEvent.pointerDown(document.body))
    expect(result.current).toBe(true)
    act(() => void fireEvent.keyDown(document.body, { key: 'Tab' }))
    expect(result.current).toBe(false)
  })

  it.each(['metaKey', 'ctrlKey', 'altKey'])('ignores a shortcut held with %s', (modifier) => {
    const { result } = renderHook(() => usePointerModality())
    act(() => void fireEvent.pointerDown(document.body))
    act(() => void fireEvent.keyDown(document.body, { key: 'c', [modifier]: true }))
    expect(result.current).toBe(true)
  })

  it('counts Option+Tab as a key press', () => {
    const { result } = renderHook(() => usePointerModality())
    act(() => void fireEvent.pointerDown(document.body))
    act(() => void fireEvent.keyDown(document.body, { key: 'Tab', altKey: true }))
    expect(result.current).toBe(false)
  })

  it('sees a press whose propagation is stopped', () => {
    const { result } = renderHook(() => usePointerModality())
    const stop = (event: Event): void => event.stopPropagation()
    document.body.addEventListener('pointerdown', stop)
    act(() => void fireEvent.pointerDown(document.body))
    document.body.removeEventListener('pointerdown', stop)
    expect(result.current).toBe(true)
  })
})
