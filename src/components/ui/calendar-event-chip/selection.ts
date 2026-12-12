import * as React from 'react'
import type { CalendarEvent } from './calendar-event-chip'

/**
 * Selected-event ids for a calendar view: controlled (`selectedIds`) or uncontrolled
 * (`defaultSelectedIds`). Shared by `WeekCalendarView` and `MonthCalendarView`.
 */
export interface UseEventSelectionOptions {
  readonly selectedIds?: readonly string[]
  readonly defaultSelectedIds?: readonly string[]
  readonly onChange?: (ids: readonly string[]) => void
}

export interface EventSelection {
  readonly ids: readonly string[]
  readonly isSelected: (id: string) => boolean
  /** Add the id when absent, remove it when present. */
  readonly toggle: (id: string) => void
  readonly set: (ids: readonly string[]) => void
  readonly clear: () => void
}

const EMPTY: readonly string[] = []

export function useEventSelection({
  selectedIds,
  defaultSelectedIds,
  onChange,
}: UseEventSelectionOptions): EventSelection {
  const [internal, setInternal] = React.useState<readonly string[]>(defaultSelectedIds ?? EMPTY)
  const controlled = selectedIds !== undefined
  const ids = controlled ? selectedIds : internal
  const idsRef = React.useRef(ids)
  idsRef.current = ids

  const set = React.useCallback(
    (next: readonly string[]): void => {
      if (!controlled) setInternal(next)
      onChange?.(next)
    },
    [controlled, onChange],
  )
  const toggle = React.useCallback(
    (id: string): void => {
      const cur = idsRef.current
      set(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])
    },
    [set],
  )
  const clear = React.useCallback((): void => {
    if (idsRef.current.length > 0) set(EMPTY)
  }, [set])
  const isSelected = React.useCallback((id: string): boolean => ids.includes(id), [ids])

  return React.useMemo(
    () => ({ ids, isSelected, toggle, set, clear }),
    [ids, isSelected, toggle, set, clear],
  )
}

/**
 * What a calendar view passes to its `confirmLockedChange` prop before a user action touches a
 * locked event. Versioned API: `events` holds only the locked events the action would change, as
 * they are now (the base event for a recurrence instance).
 */
export interface LockedChangeContext {
  /** `'move'`: a drag or `moveByDays`; `'delete'`; `'edit'`: a field change, resize included. */
  readonly action: 'move' | 'delete' | 'edit'
  readonly events: readonly CalendarEvent[]
}

/** A view's `confirmLockedChange` prop: `true` lets the action change the locked events too. */
export type ConfirmLockedChange = (ctx: LockedChangeContext) => boolean | Promise<boolean>

/**
 * Decides which of `events` an action may change, then calls `apply` with them once. No locked
 * event: all of them, without asking. Otherwise `confirm` gets the locked ones; `true` applies
 * all, `false` (or a rejected promise) only the unlocked ones, and with no `confirm` locked events
 * are skipped. An async answer is awaited before `apply` runs, so nothing changes optimistically.
 */
export function gateLockedChange(
  confirm: ConfirmLockedChange | undefined,
  action: LockedChangeContext['action'],
  events: readonly CalendarEvent[],
  apply: (allowed: readonly CalendarEvent[]) => void,
): void {
  const locked = events.filter((e) => e.locked === true)
  if (locked.length === 0) {
    apply(events)
    return
  }
  const settle = (ok: boolean): void => {
    apply(ok ? events : events.filter((e) => e.locked !== true))
  }
  if (confirm === undefined) {
    settle(false)
    return
  }
  let answer: boolean | Promise<boolean>
  try {
    answer = confirm({ action, events: locked })
  } catch {
    // A confirm that throws synchronously refuses, like a rejected promise.
    settle(false)
    return
  }
  if (typeof answer === 'boolean') settle(answer)
  else void answer.then(settle, () => settle(false))
}

/**
 * Context handed to the `selectionToolbar` slot. Every action fans out to the view's per-event
 * handlers (`onEventMove` / `onEventDelete` / `onEventEdit`), one call per selected event, and
 * updates the view's local events the same way a single-event action does. Locked selected events
 * are left alone unless the view's `confirmLockedChange` returns (or resolves) `true`.
 */
/**
 * Applies an `editSelected` patch. A patch that sets `color` without `colorHex` clears `colorHex`
 * explicitly (#277): a named colour replaces a custom one, and the explicit `undefined` survives
 * a consumer merging the patched event into its own record.
 */
export function patchEvent(
  event: CalendarEvent,
  patch: Partial<Omit<CalendarEvent, 'id'>>,
): CalendarEvent {
  const clearHex = 'color' in patch && !('colorHex' in patch)
  return { ...event, ...patch, ...(clearHex ? { colorHex: undefined } : {}) }
}

export interface EventSelectionContext {
  readonly selectedEvents: readonly CalendarEvent[]
  readonly clear: () => void
  /** Shift every selected event by whole local calendar days (negative = earlier). */
  readonly moveByDays: (days: number) => void
  readonly deleteSelected: () => void
  /** Apply the same field patch (color, locked, …) to every selected event. */
  readonly editSelected: (patch: Partial<Omit<CalendarEvent, 'id'>>) => void
}
