import * as React from 'react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_SWATCH, FORCED_SWATCH_REST, FORCED_SWATCH_SELECTED } from '@/lib/forced-colors'
import { MINUTES_PER_DAY, MINUTES_PER_HOUR } from '@/lib/minutes'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { eventColorVariants, type CalendarEventColor } from '@/components/ui/calendar-event-chip'
import { TimeInput } from '@/components/ui/time-input'
import { SHORT_DAY_NAMES } from '@/lib/day-names'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const ALL_COLORS: readonly CalendarEventColor[] = [
  'default',
  'blue',
  'violet',
  'indigo',
  'teal',
  'cyan',
  'sky',
  'green',
  'lime',
  'amber',
  'orange',
  'red',
  'rose',
  'pink',
  'fuchsia',
]

/** Sentinel `Select` item value for the "No activity" default choice. Radix `Select.Item`
 * forbids an empty-string value (reserved to mean "clear the selection"), so a distinct
 * sentinel stands in for it; the submit payload still maps this to `activityId: null`. */
const NO_ACTIVITY_VALUE = '__none__'

/** Sentinel `Select` item value for the "New activity…" escape hatch. */
const NEW_ACTIVITY_VALUE = '__new__'

/**
 * Adds `minutes` to a local `HH:MM` wall-clock time string, wrapping past midnight.
 * Pure string/number arithmetic — no `Date`/ISO parsing, so there is no UTC-offset
 * conversion to get wrong (per the repo's local-wall-clock invariant).
 */
function addMinutesToTimeString(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = ((h * MINUTES_PER_HOUR + m + minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY
  const wrapped = total % MINUTES_PER_DAY
  const hh = String(Math.floor(wrapped / MINUTES_PER_HOUR)).padStart(2, '0')
  const mm = String(wrapped % MINUTES_PER_HOUR).padStart(2, '0')
  return `${hh}:${mm}`
}

const inputCls = `w-full rounded border border-input bg-background px-2 py-1 text-xs text-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`

const labelCls = 'mb-0.5 block text-[11px] font-medium text-muted-foreground'

const SLOTS_PER_DAY = 96

// Slot 96 (the bottom of the day) reads as 00:00; `endsAtBottom` marks it as the next day's.
function slotToTimeString(slot: number): string {
  const totalMins = (slot % SLOTS_PER_DAY) * 15
  const h = String(Math.floor(totalMins / MINUTES_PER_HOUR)).padStart(2, '0')
  const m = String(totalMins % MINUTES_PER_HOUR).padStart(2, '0')
  return `${h}:${m}`
}

function addDaysISO(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + days)
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}

/** `date` as offsetless local wall-clock text, the form the drawn slots use. */
function localText(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
}

/**
 * A drawn time in the hour a spring-forward skips does not exist and resolves an hour later, so the
 * range would save longer, shorter or empty: end it the drawn duration after its start instead. A
 * range whose two times both exist keeps them. The texts are offsetless, so reading them as UTC
 * gives the drawn length.
 */
function keepDrawnDuration<T extends { start: string; end: string; allDay?: boolean }>(slot: T): T {
  const exists = (text: string): boolean => localText(new Date(text)) === text
  if (slot.allDay === true || (exists(slot.start) && exists(slot.end))) return slot
  const drawn = Date.parse(`${slot.end}Z`) - Date.parse(`${slot.start}Z`)
  return { ...slot, end: localText(new Date(new Date(slot.start).getTime() + drawn)) }
}

/**
 * A Shift+drag create's one copy per covered day (#372), from the form's own payload for the first
 * day. The form writes `start` / `end` as offsetless local wall-clock text (`YYYY-MM-DDTHH:MM:SS`),
 * so each copy steps that text's date with `addDaysISO` and keeps its time. Stepping a parsed
 * `Date` instead loses the drawn time wherever it does not exist on the first day: Santiago skips
 * 00:00 on 6 Sep 2026, so a 00:00 there parses to 01:00 and every later copy started at 01:00.
 *
 * An all-day copy is exactly its own day, [its midnight, the next midnight). A drawn range that
 * wraps past midnight makes a single all-day create cover two days, but here every copy covering
 * two days would overlap the next one while the form says "Creates N events"; one day each gives
 * the N non-overlapping days the form lists.
 */
export function fanOutCreate(
  payload: EventCreateSubmitPayload,
  dayCount: number,
): EventCreateSubmitPayload[] {
  if (dayCount === 1) return [keepDrawnDuration(payload)]
  const [startDate, startTime] = payload.start.split('T')
  const [endDate, endTime] = payload.end.split('T')
  const endOffset = payload.allDay || endDate !== startDate ? 1 : 0
  return Array.from({ length: dayCount }, (_, i) => {
    const day = addDaysISO(startDate, i)
    return keepDrawnDuration({
      ...payload,
      start: `${day}T${startTime}`,
      end: `${addDaysISO(day, endOffset)}T${endTime}`,
    })
  })
}

interface CreateDraft {
  title: string
  color: CalendarEventColor
  location: string
  description: string
  startTime: string
  endTime: string
  /** The end is the bottom of the day (next 00:00), even when it equals the start. */
  endsAtBottom: boolean
  allDay: boolean
}

function minutesOfDay(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * MINUTES_PER_HOUR + m
}

/** Moves the start and carries the end along, so the length (up to a full day) stays the same. */
function moveStart(d: CreateDraft, startTime: string): CreateDraft {
  const wrapped = minutesOfDay(d.endTime) - minutesOfDay(d.startTime)
  const isNextDay = d.endsAtBottom || wrapped < 0
  const length = isNextDay ? wrapped + MINUTES_PER_DAY : wrapped
  return {
    ...d,
    startTime,
    endTime: addMinutesToTimeString(startTime, length),
    endsAtBottom:
      length === MINUTES_PER_DAY ||
      (length > 0 && minutesOfDay(startTime) + length === MINUTES_PER_DAY),
  }
}

/**
 * Shape emitted to `onSubmit`. An explicit interface (no longer `Omit<CalendarEvent, 'id'>`):
 * recurring creation moved app-side, so the create surface no longer emits any recurrence
 * fields. Multi-day drag-create display fan-out is synthesized by `WeekCalendarView` from the
 * drawn slot span, not carried on this payload.
 */
export interface EventCreateSubmitPayload {
  readonly title: string
  readonly start: string
  readonly end: string
  readonly allDay?: boolean
  readonly color?: CalendarEventColor
  readonly location?: string
  readonly description?: string
  /**
   * Present only when the create form rendered an activity picker
   * (`createActivityOptions` was provided): `null` for "No activity",
   * otherwise the selected `CreateActivityOption.id`.
   */
  readonly activityId?: string | null
}

/**
 * What the create form's "More options" button hands to the app: the form as it stands. The same
 * fields as a submit, except that `title` may still be empty.
 */
export interface EventCreateMoreOptionsPayload extends EventCreateSubmitPayload {
  /**
   * Days the drawn slot covers: 1, or more after a Shift+drag across days. `start` / `end` are the
   * first day's; submitting the form instead would create one event on each of these days.
   */
  readonly dayCount: number
}

/** One selectable activity in the create form's activity picker. */
export interface CreateActivityOption {
  readonly id: string
  readonly label: string
  readonly color?: CalendarEventColor
  readonly defaultDurationMin?: number
}

/**
 * Optional field seeding applied on top of activity-option seeding when the form is
 * opened via a controlled create request (reopen / duplicate). Each present key wins
 * over the value derived from the preselected activity option.
 */
export interface EventCreateDraftSeed {
  readonly title?: string
  readonly color?: CalendarEventColor
  readonly location?: string
  readonly description?: string
}

export interface EventCreateFormProps {
  readonly startSlot: number
  readonly endSlot: number
  readonly date: string
  readonly dayCount: number
  readonly days: Date[]
  readonly startDayIdx: number
  readonly currentDayIdx: number
  readonly use24h?: boolean
  /**
   * When provided, renders an activity picker at the top of the form:
   * "No activity" (default) · one item per option · "New activity…" (only
   * when `onCreateActivityRequest` is also provided). Selecting an option
   * seeds `title`/`color` once per selection change; user edits made after
   * seeding are never overwritten by a re-render.
   */
  readonly createActivityOptions?: readonly CreateActivityOption[]
  /**
   * Fires when "New activity…" is selected, with the drawn slot's ISO
   * bounds. The caller is expected to close this popover in response.
   */
  readonly onCreateActivityRequest?: (slot: {
    readonly start: string
    readonly end: string
  }) => void
  /**
   * Preselects this activity in the picker on first mount (controlled reopen /
   * duplicate). `null`/absent leaves "No activity" selected. Title and color seed
   * from the matching `createActivityOptions` entry unless overridden by `initialDraft`.
   */
  readonly initialActivityId?: string | null
  /**
   * Seeds the form's editable fields on first mount. Each present key wins over the
   * value derived from the `initialActivityId` option.
   */
  readonly initialDraft?: EventCreateDraftSeed
  readonly onSubmit: (draft: EventCreateSubmitPayload) => void
  readonly onCancel: () => void
  /** Renders the "More options" button; called with the draft as it stands, never validated. */
  readonly onMoreOptions?: (draft: EventCreateSubmitPayload) => void
  readonly moreOptionsLabel?: string
}

export function EventCreateForm({
  startSlot,
  endSlot,
  date,
  dayCount,
  days,
  startDayIdx,
  currentDayIdx,
  use24h = false,
  createActivityOptions,
  onCreateActivityRequest,
  initialActivityId,
  initialDraft,
  onSubmit,
  onCancel,
  onMoreOptions,
  moreOptionsLabel = 'More options',
}: EventCreateFormProps): React.JSX.Element {
  const minDayIdx = Math.min(startDayIdx, currentDayIdx)
  const maxDayIdx = Math.max(startDayIdx, currentDayIdx)
  const coveredDays = days.slice(minDayIdx, maxDayIdx + 1)

  // Seed once from the controlled create request: activity-option values first,
  // then `initialDraft` overrides on top (spec precedence: option < draft).
  const [draft, setDraft] = React.useState<CreateDraft>(() => {
    const seedOption = createActivityOptions?.find((o) => o.id === initialActivityId)
    return {
      title: initialDraft?.title ?? seedOption?.label ?? '',
      color: initialDraft?.color ?? seedOption?.color ?? 'default',
      location: initialDraft?.location ?? '',
      description: initialDraft?.description ?? '',
      startTime: slotToTimeString(startSlot),
      endTime: slotToTimeString(endSlot),
      endsAtBottom: endSlot >= SLOTS_PER_DAY,
      allDay: false,
    }
  })
  const [activitySelection, setActivitySelection] = React.useState<string>(
    initialActivityId != null ? initialActivityId : NO_ACTIVITY_VALUE,
  )

  const selectedActivity = createActivityOptions?.find((o) => o.id === activitySelection)
  const snapMinutes = selectedActivity?.defaultDurationMin

  // The drawn slot's timed bounds. `endsAtBottom` holds while the end is still the untouched
  // 00:00 of the next day.
  const endsNextDay = draft.endsAtBottom || draft.endTime < draft.startTime

  function computeSlotIso(): { start: string; end: string } {
    const endDate = endsNextDay ? addDaysISO(date, 1) : date
    return {
      start: `${date}T${draft.startTime}:00`,
      end: `${endDate}T${draft.endTime}:00`,
    }
  }

  // All-day: [start, end) is local midnight of the first day to the local midnight after the last
  // day (the month view's exclusive-end convention). A range wrapping past midnight covers two days.
  function computeAllDayIso(): { start: string; end: string } {
    const lastDayOffset = !draft.endsAtBottom && draft.endTime < draft.startTime ? 1 : 0
    return {
      start: `${date}T00:00:00`,
      end: `${addDaysISO(date, lastDayOffset + 1)}T00:00:00`,
    }
  }

  function handleActivitySelect(value: string): void {
    if (value === NEW_ACTIVITY_VALUE) {
      onCreateActivityRequest?.(keepDrawnDuration(computeSlotIso()))
      return
    }
    setActivitySelection(value)
    const option = createActivityOptions?.find((o) => o.id === value)
    if (option !== undefined) {
      setDraft((d) => ({
        ...d,
        title: option.label,
        color: option.color ?? d.color,
      }))
    }
  }

  function handleSnapDuration(minutes: number): void {
    setDraft((d) => ({
      ...d,
      endTime: addMinutesToTimeString(d.startTime, minutes),
      endsAtBottom: false,
    }))
  }

  function buildPayload(): EventCreateSubmitPayload {
    const { start, end } = draft.allDay ? computeAllDayIso() : computeSlotIso()
    return {
      title: draft.title,
      start,
      end,
      allDay: draft.allDay || undefined,
      color: draft.color !== 'default' ? draft.color : undefined,
      location: draft.location !== '' ? draft.location : undefined,
      description: draft.description !== '' ? draft.description : undefined,
      ...(createActivityOptions !== undefined
        ? {
            activityId: activitySelection === NO_ACTIVITY_VALUE ? null : activitySelection,
          }
        : {}),
    }
  }

  function handleSubmit(e: React.FormEvent): void {
    e.preventDefault()
    onSubmit(buildPayload())
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5 px-3 py-3">
      {createActivityOptions !== undefined && (
        <div>
          <label htmlFor="create-event-activity" className={labelCls}>
            Activity
          </label>
          <Select value={activitySelection} onValueChange={handleActivitySelect}>
            <SelectTrigger id="create-event-activity" aria-label="Activity" className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_ACTIVITY_VALUE}>No activity</SelectItem>
              {createActivityOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
              {onCreateActivityRequest !== undefined && (
                <SelectItem value={NEW_ACTIVITY_VALUE}>New activity…</SelectItem>
              )}
            </SelectContent>
          </Select>
          {snapMinutes !== undefined && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-1.5 h-6 px-2 text-[11px]"
              onClick={() => handleSnapDuration(snapMinutes)}
            >
              Use {snapMinutes} min
            </Button>
          )}
        </div>
      )}

      <div>
        <label htmlFor="create-event-title" className={labelCls}>
          Event title
        </label>
        <input
          id="create-event-title"
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          required
          className={inputCls}
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
        />
      </div>

      <div>
        <p className={labelCls} aria-hidden="true">
          Color
        </p>
        <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Color">
          {ALL_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Color: ${c}`}
              aria-pressed={draft.color === c}
              onClick={() => setDraft((d) => ({ ...d, color: c }))}
              className={cn(
                eventColorVariants({ color: c }),
                'h-5 w-5 cursor-pointer overflow-visible rounded-full p-0 ring-offset-surface',
                `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1`,
                FORCED_SWATCH,
                draft.color === c
                  ? `ring-2 ring-ring ring-offset-1 ${FORCED_SWATCH_SELECTED}`
                  : FORCED_SWATCH_REST,
              )}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          id="create-event-allday"
          type="checkbox"
          checked={draft.allDay}
          onChange={(e) => setDraft((d) => ({ ...d, allDay: e.target.checked }))}
          className="h-3.5 w-3.5"
        />
        <label htmlFor="create-event-allday" className={cn(labelCls, 'mb-0')}>
          All day
        </label>
      </div>

      {!draft.allDay && (
        <div className="flex flex-col gap-2">
          <div>
            <label htmlFor="create-event-start" className={labelCls}>
              Start
            </label>
            <TimeInput
              id="create-event-start"
              label="Start"
              value={draft.startTime}
              onChange={(v) => setDraft((d) => moveStart(d, v))}
              use24h={use24h}
            />
          </div>
          <div>
            <div className="flex items-center gap-1">
              <label htmlFor="create-event-end" className={labelCls}>
                End
              </label>
              {endsNextDay && <span className="text-[10px] text-muted-foreground">+1 day</span>}
            </div>
            <TimeInput
              id="create-event-end"
              label="End"
              value={draft.endTime}
              onChange={(v) =>
                // TimeInput reports typed text even when it matches; only a real change drops the flag.
                setDraft((d) => (v === d.endTime ? d : { ...d, endTime: v, endsAtBottom: false }))
              }
              use24h={use24h}
            />
          </div>
        </div>
      )}

      <div>
        <label htmlFor="create-event-location" className={labelCls}>
          Location
        </label>
        <input
          id="create-event-location"
          className={inputCls}
          value={draft.location}
          onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
        />
      </div>

      <div>
        <label htmlFor="create-event-desc" className={labelCls}>
          Description
        </label>
        <textarea
          id="create-event-desc"
          rows={2}
          className={cn(inputCls, 'resize-none')}
          value={draft.description}
          onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
        />
      </div>

      {dayCount > 1 && (
        <p className="text-[10px] text-muted-foreground">
          Creates {dayCount} events:{' '}
          {coveredDays.map((day) => `${SHORT_DAY_NAMES[day.getDay()]} ${day.getDate()}`).join(', ')}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="submit" size="sm">
          Create
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        {onMoreOptions !== undefined && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto h-auto min-h-8 max-w-full whitespace-normal px-1.5"
            onClick={() => onMoreOptions(buildPayload())}
          >
            {moreOptionsLabel}
          </Button>
        )}
      </div>
    </form>
  )
}
