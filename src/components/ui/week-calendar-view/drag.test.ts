import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useDragState } from './drag'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'

const ev: CalendarEvent = {
  id: 'e1',
  title: 'Test',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T10:00:00',
}

describe('useDragState', () => {
  it('initial state is idle', () => {
    const { result } = renderHook(() => useDragState())
    expect(result.current[0].type).toBe('idle')
  })

  it('startCreate sets startDayIdx = currentDayIdx = dayIdx and startSlot = currentSlot', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startCreate(2, 36))
    const mode = result.current[0]
    expect(mode.type).toBe('creating')
    if (mode.type === 'creating') {
      expect(mode.startDayIdx).toBe(2)
      expect(mode.currentDayIdx).toBe(2)
      expect(mode.startSlot).toBe(36)
      expect(mode.currentSlot).toBe(36)
    }
  })

  it('startMove transitions to moving with correct fields', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startMove(ev, 1, 2))
    const mode = result.current[0]
    expect(mode.type).toBe('moving')
    if (mode.type === 'moving') {
      expect(mode.event.id).toBe('e1')
      expect(mode.dayIdx).toBe(1)
      expect(mode.slotOffset).toBe(2)
    }
  })

  it('startRecurrenceSelect sets startDayIdx = currentDayIdx = dayIdx', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startRecurrenceSelect(ev, 3))
    const mode = result.current[0]
    expect(mode.type).toBe('recurrence-select')
    if (mode.type === 'recurrence-select') {
      expect(mode.event.id).toBe('e1')
      expect(mode.startDayIdx).toBe(3)
      expect(mode.currentDayIdx).toBe(3)
    }
  })

  it('startResizeEnd transitions to resizing-end', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startResizeEnd(ev, 2, 40))
    const mode = result.current[0]
    expect(mode.type).toBe('resizing-end')
    if (mode.type === 'resizing-end') {
      expect(mode.dayIdx).toBe(2)
      expect(mode.currentSlot).toBe(40)
    }
  })

  it('startResizeStart transitions to resizing-start', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startResizeStart(ev, 1, 36))
    const mode = result.current[0]
    expect(mode.type).toBe('resizing-start')
    if (mode.type === 'resizing-start') {
      expect(mode.dayIdx).toBe(1)
      expect(mode.currentSlot).toBe(36)
    }
  })

  it('updateSlot keeps creating on the start day without multiDay', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startCreate(0, 32))
    act(() => result.current[1].updateSlot(3, 44))
    const mode = result.current[0]
    if (mode.type !== 'creating') throw new Error('expected creating')
    expect(mode.currentDayIdx).toBe(0)
    expect(mode.currentSlot).toBe(44)
  })

  it('updateSlot updates both currentDayIdx and currentSlot in creating mode with multiDay', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startCreate(0, 32))
    act(() => result.current[1].updateSlot(3, 44, true))
    const mode = result.current[0]
    if (mode.type === 'creating') {
      expect(mode.startDayIdx).toBe(0)
      expect(mode.currentDayIdx).toBe(3)
      expect(mode.startSlot).toBe(32)
      expect(mode.currentSlot).toBe(44)
    }
  })

  it('updateSlot updates both dayIdx and currentSlot in moving mode', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startMove(ev, 0, 0))
    act(() => result.current[1].updateSlot(4, 36))
    const mode = result.current[0]
    if (mode.type === 'moving') {
      expect(mode.dayIdx).toBe(4)
      expect(mode.currentSlot).toBe(36)
    }
  })

  it('updateSlot updates only currentSlot in resizing-end (day fixed)', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startResizeEnd(ev, 2, 36))
    act(() => result.current[1].updateSlot(5, 44))
    const mode = result.current[0]
    if (mode.type === 'resizing-end') {
      expect(mode.dayIdx).toBe(2)
      expect(mode.currentSlot).toBe(44)
    }
  })

  it('updateSlot updates only currentSlot in resizing-start (day fixed)', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startResizeStart(ev, 2, 36))
    act(() => result.current[1].updateSlot(5, 28))
    const mode = result.current[0]
    if (mode.type === 'resizing-start') {
      expect(mode.dayIdx).toBe(2)
      expect(mode.currentSlot).toBe(28)
    }
  })

  // #375: `moved` tells a press-release from a drag that came back to where it pressed. It is
  // measured against the press slot, never the seed (a later-day end seeds the column bottom).
  describe.each(['resizing-end', 'resizing-start'] as const)('%s moved flag', (type) => {
    function start(actions: ReturnType<typeof useDragState>[1], pressSlot?: number): void {
      if (type === 'resizing-end') actions.startResizeEnd(ev, 2, 36, false, pressSlot)
      else actions.startResizeStart(ev, 2, 36, false, pressSlot)
    }

    function moved(mode: ReturnType<typeof useDragState>[0]): boolean {
      if (mode.type !== type) throw new Error(`expected ${type}`)
      return mode.moved
    }

    it('starts unmoved', () => {
      const { result } = renderHook(() => useDragState())
      act(() => start(result.current[1]))
      expect(moved(result.current[0])).toBe(false)
    })

    it('stays unmoved while the pointer stays on the seeded slot without a press slot', () => {
      const { result } = renderHook(() => useDragState())
      act(() => start(result.current[1]))
      act(() => result.current[1].updateSlot(2, 36))
      expect(moved(result.current[0])).toBe(false)
    })

    it('stays unmoved while the pointer stays on a press slot other than the seed', () => {
      const { result } = renderHook(() => useDragState())
      act(() => start(result.current[1], 37))
      act(() => result.current[1].updateSlot(2, 37))
      expect(moved(result.current[0])).toBe(false)
    })

    it('is moved once the pointer leaves the press slot, even onto the seed', () => {
      const { result } = renderHook(() => useDragState())
      act(() => start(result.current[1], 37))
      act(() => result.current[1].updateSlot(2, 36))
      expect(moved(result.current[0])).toBe(true)
    })

    it('stays moved after leaving the press slot and coming back', () => {
      const { result } = renderHook(() => useDragState())
      act(() => start(result.current[1]))
      act(() => result.current[1].updateSlot(2, 40))
      expect(moved(result.current[0])).toBe(true)
      act(() => result.current[1].updateSlot(2, 36))
      expect(moved(result.current[0])).toBe(true)
    })
  })

  it('updateSlot updates only currentDayIdx in recurrence-select mode', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startRecurrenceSelect(ev, 1))
    act(() => result.current[1].updateSlot(4, 36))
    const mode = result.current[0]
    if (mode.type === 'recurrence-select') {
      expect(mode.startDayIdx).toBe(1)
      expect(mode.currentDayIdx).toBe(4)
    }
  })

  it('reset returns to idle from any mode', () => {
    const { result } = renderHook(() => useDragState())
    act(() => result.current[1].startCreate(0, 32))
    act(() => result.current[1].reset())
    expect(result.current[0].type).toBe('idle')
  })

  it('reset from idle does not re-render (touch scroll cancels call it per event)', () => {
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useDragState()
    })
    const before = renders
    act(() => result.current[1].reset())
    act(() => result.current[1].reset())
    expect(renders).toBe(before)
    expect(result.current[0].type).toBe('idle')
  })

  it('updateSlot is a no-op when in idle mode', () => {
    const { result } = renderHook(() => useDragState())
    // mode starts idle; calling updateSlot should leave it idle
    act(() => result.current[1].updateSlot(2, 16))
    expect(result.current[0].type).toBe('idle')
  })

  it('actions object is stable across renders', () => {
    const { result, rerender } = renderHook(() => useDragState())
    const actions1 = result.current[1]
    rerender()
    const actions2 = result.current[1]
    expect(actions1).toBe(actions2)
  })
})
