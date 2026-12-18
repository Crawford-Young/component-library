import { useMemo, useState } from 'react'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'

export type DragMode =
  | { type: 'idle' }
  | {
      type: 'creating'
      startDayIdx: number
      currentDayIdx: number
      startSlot: number
      currentSlot: number
    }
  | {
      type: 'moving'
      event: CalendarEvent
      dayIdx: number
      currentSlot: number
      slotOffset: number
      isRecurDrag: boolean
    }
  | {
      type: 'resizing-end'
      event: CalendarEvent
      dayIdx: number
      currentSlot: number
      isRecurDrag: boolean
      /** The slot the pointer pressed on; the seed can differ (a later-day end seeds the bottom). */
      pressSlot: number
      /** The pointer has left the press slot at least once; a press-release never has (#375). */
      moved: boolean
    }
  | {
      type: 'resizing-start'
      event: CalendarEvent
      dayIdx: number
      currentSlot: number
      isRecurDrag: boolean
      /** The slot the pointer pressed on; the seed can differ (a later-day end seeds the bottom). */
      pressSlot: number
      /** The pointer has left the press slot at least once; a press-release never has (#375). */
      moved: boolean
    }
  | { type: 'recurrence-select'; event: CalendarEvent; startDayIdx: number; currentDayIdx: number }

export interface DragActions {
  startCreate: (dayIdx: number, startSlot: number) => void
  startMove: (
    event: CalendarEvent,
    dayIdx: number,
    slotOffset: number,
    initialSlot?: number,
    isRecurDrag?: boolean,
  ) => void
  startRecurrenceSelect: (event: CalendarEvent, dayIdx: number) => void
  /** `pressSlot` (default `currentSlot`) is where the pointer pressed; `moved` is measured from it. */
  startResizeEnd: (
    event: CalendarEvent,
    dayIdx: number,
    currentSlot: number,
    isRecurDrag?: boolean,
    pressSlot?: number,
  ) => void
  /** `pressSlot` (default `currentSlot`) is where the pointer pressed; `moved` is measured from it. */
  startResizeStart: (
    event: CalendarEvent,
    dayIdx: number,
    currentSlot: number,
    isRecurDrag?: boolean,
    pressSlot?: number,
  ) => void
  /**
   * `multiDay` (Shift held) lets a `creating` drag follow the pointer across day
   * columns; without it the drag stays on its start day.
   */
  updateSlot: (dayIdx: number, slot: number, multiDay?: boolean) => void
  reset: () => void
}

export function useDragState(): [DragMode, DragActions] {
  const [mode, setMode] = useState<DragMode>({ type: 'idle' })

  const actions = useMemo<DragActions>(
    () => ({
      startCreate(dayIdx, startSlot) {
        setMode({
          type: 'creating',
          startDayIdx: dayIdx,
          currentDayIdx: dayIdx,
          startSlot,
          currentSlot: startSlot,
        })
      },
      startMove(event, dayIdx, slotOffset, initialSlot = 0, isRecurDrag = false) {
        setMode({
          type: 'moving',
          event,
          dayIdx,
          currentSlot: initialSlot,
          slotOffset,
          isRecurDrag,
        })
      },
      startRecurrenceSelect(event, dayIdx) {
        setMode({ type: 'recurrence-select', event, startDayIdx: dayIdx, currentDayIdx: dayIdx })
      },
      startResizeEnd(event, dayIdx, currentSlot, isRecurDrag = false, pressSlot = currentSlot) {
        setMode({
          type: 'resizing-end',
          event,
          dayIdx,
          currentSlot,
          isRecurDrag,
          pressSlot,
          moved: false,
        })
      },
      startResizeStart(event, dayIdx, currentSlot, isRecurDrag = false, pressSlot = currentSlot) {
        setMode({
          type: 'resizing-start',
          event,
          dayIdx,
          currentSlot,
          isRecurDrag,
          pressSlot,
          moved: false,
        })
      },
      updateSlot(dayIdx, slot, multiDay = false) {
        setMode((prev) => {
          if (prev.type === 'creating') {
            const currentDayIdx = multiDay ? dayIdx : prev.startDayIdx
            return { ...prev, currentDayIdx, currentSlot: slot }
          }
          if (prev.type === 'moving') return { ...prev, dayIdx, currentSlot: slot }
          if (prev.type === 'resizing-end' || prev.type === 'resizing-start') {
            return { ...prev, currentSlot: slot, moved: prev.moved || slot !== prev.pressSlot }
          }
          if (prev.type === 'recurrence-select') return { ...prev, currentDayIdx: dayIdx }
          return prev
        })
      },
      reset() {
        // Same state when already idle: a touch scroll cancels per event and must not re-render.
        setMode((prev) => (prev.type === 'idle' ? prev : { type: 'idle' }))
      },
    }),
    [],
  )

  return [mode, actions]
}
