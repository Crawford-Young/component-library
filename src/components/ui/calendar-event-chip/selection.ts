import * as React from 'react'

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
 * Context handed to the `selectionToolbar` slot. Every action fans out to the view's per-event
 * handlers (`onEventMove` / `onEventDelete` / `onEventEdit`), one call per selected event, and
 * updates the view's local events the same way a single-event action does.
 */
export interface EventSelectionContext {
  readonly selectedEvents: readonly import('./calendar-event-chip').CalendarEvent[]
  readonly clear: () => void
  /** Shift every selected event by whole local calendar days (negative = earlier). */
  readonly moveByDays: (days: number) => void
  readonly deleteSelected: () => void
  /** Apply the same field patch (color, locked, …) to every selected event. */
  readonly editSelected: (
    patch: Partial<Omit<import('./calendar-event-chip').CalendarEvent, 'id'>>,
  ) => void
}
