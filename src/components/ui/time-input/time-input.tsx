import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { ANY_FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_FILL, FORCED_FILL_INNER_FOCUS } from '@/lib/forced-colors'

export type TimeInputSize = 'sm' | 'md' | 'compact'

export interface TimeInputProps {
  readonly value: string
  readonly onChange: (value: string) => void
  readonly id?: string
  readonly label?: string
  readonly disabled?: boolean
  readonly className?: string
  readonly use24h?: boolean
  /**
   * `sm` (h-7, default) for dense calendar contexts; `md` (h-10) to match form controls;
   * `compact` (h-7, about 40px narrower than `sm`) for a phone column where `sm` doesn't fit on
   * one row. Every button stays at least 24px wide, and grows to 44px tall on coarse (touch)
   * pointers (#249). A row with no room wraps: AM/PM first, then the minutes.
   */
  readonly size?: TimeInputSize
  /** Names the hour/minute group from a visible label element. */
  readonly 'aria-labelledby'?: string
  /** Set on both the hour and minute fields. */
  readonly 'aria-invalid'?: React.AriaAttributes['aria-invalid']
  /** Set on both the hour and minute fields. */
  readonly 'aria-describedby'?: string
}

function parse12h(time: string): { hour: number; minute: number; ampm: 'AM' | 'PM' } {
  const [hStr = '0', mStr = '0'] = time.split(':')
  const h = parseInt(hStr, 10)
  const m = parseInt(mStr, 10)
  return {
    hour: h % 12 === 0 ? 12 : h % 12,
    minute: m,
    ampm: h < 12 ? 'AM' : 'PM',
  }
}

function to24h(hour: number, minute: number, ampm: 'AM' | 'PM'): string {
  let h = hour === 12 ? 0 : hour
  if (ampm === 'PM') h += 12
  return `${h.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
}

function parseMilitary(time: string): { hour: number; minute: number } {
  const [hStr = '0', mStr = '0'] = time.split(':')
  return { hour: parseInt(hStr, 10), minute: parseInt(mStr, 10) }
}

function emitMilitary(hour: number, minute: number): string {
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
}

function incrementHour12(hour: number, ampm: 'AM' | 'PM'): { hour: number; ampm: 'AM' | 'PM' } {
  if (hour === 11) return { hour: 12, ampm: ampm === 'AM' ? 'PM' : 'AM' }
  if (hour === 12) return { hour: 1, ampm }
  return { hour: hour + 1, ampm }
}

function decrementHour12(hour: number, ampm: 'AM' | 'PM'): { hour: number; ampm: 'AM' | 'PM' } {
  if (hour === 12) return { hour: 11, ampm: ampm === 'AM' ? 'PM' : 'AM' }
  if (hour === 1) return { hour: 12, ampm }
  return { hour: hour - 1, ampm }
}

/** A spinbutton key or wheel step: one up or down, or straight to the field's minimum / maximum. */
type Step = 1 | -1 | 'first' | 'last'

const KEY_STEPS: Readonly<Partial<Record<string, Step>>> = {
  ArrowUp: 1,
  ArrowDown: -1,
  Home: 'first',
  End: 'last',
}

/** The step a key asks for; a modified key is the browser's. */
function keyStep(e: React.KeyboardEvent): Step | undefined {
  return e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ? undefined : KEY_STEPS[e.key]
}

function wrapStep(value: number, step: Step, count: number): number {
  if (step === 'first') return 0
  if (step === 'last') return count - 1
  return (value + step + count) % count
}

function stepHour12(
  hour: number,
  ampm: 'AM' | 'PM',
  step: Step,
): { hour: number; ampm: 'AM' | 'PM' } {
  if (step === 'first') return { hour: 1, ampm }
  if (step === 'last') return { hour: 12, ampm }
  return step === 1 ? incrementHour12(hour, ampm) : decrementHour12(hour, ampm)
}

/** The typed hour, or null if out of range. 12h: 0 is 12 AM, 13-23 is PM, else AM/PM stays. */
function readHour(
  text: string,
  ampm: 'AM' | 'PM',
  use24h: boolean,
): { hour: number; ampm: 'AM' | 'PM' } | null {
  const v = parseInt(text, 10)
  if (isNaN(v) || v < 0 || v > 23) return null
  if (use24h) return { hour: v, ampm }
  if (v === 0) return { hour: 12, ampm: 'AM' }
  return v <= 12 ? { hour: v, ampm } : { hour: v - 12, ampm: 'PM' }
}

/** The typed minute, or null if out of range. */
function readMinute(text: string): number | null {
  const v = parseInt(text, 10)
  return isNaN(v) || v < 0 || v > 59 ? null : v
}

const pad2 = (n: number): string => String(n).padStart(2, '0')

const hourText = (hour: number, use24h: boolean): string => (use24h ? pad2(hour) : String(hour))

/**
 * What a field shows in place of the prop: the user's typing, or (`typed: false`) the text it held
 * when focused. `null` shows the prop.
 */
type Draft = { readonly text: string; readonly typed: boolean } | null

const spinnerBaseCls =
  'flex rounded border border-input bg-background ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2'
// min-w-6: a stepper is at least 24px wide (WCAG 2.5.8 / axe target-size, #222); the glyph
// alone made it 21px. Both sizes are taller than 24px already.
const btnCls =
  'min-w-6 px-1.5 text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-50'
const numBaseCls = `bg-transparent text-center text-foreground ${ANY_FOCUS_OUTLINE} disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`

// The AM/PM box clips the browser's own focus outline, so forced colours draw one inside the pill.
const FORCED_PILL_FOCUS =
  'forced-colors:focus-visible:outline-2 forced-colors:focus-visible:-outline-offset-2'

// #249 compact: narrower steppers and number fields, tighter AM/PM pills. Width stays at the 24px
// floor (a 44px-wide target would not fit a phone column); height grows to 44px on coarse pointers.
const COARSE_HEIGHT = '[@media(pointer:coarse)]:min-h-11'

interface SizeStyle {
  readonly box: string
  readonly num: string
  readonly ampm: string
  readonly btn: string
  readonly pill: string
  readonly gap: string
}

const SIZE_STYLES: Record<TimeInputSize, SizeStyle> = {
  sm: {
    box: 'h-7 text-xs',
    num: 'w-8',
    ampm: 'h-7 text-xs',
    btn: btnCls,
    pill: 'px-1.5',
    gap: 'gap-1',
  },
  md: {
    box: 'h-10 text-sm',
    num: 'w-9',
    ampm: 'h-10 text-sm',
    btn: btnCls,
    pill: 'px-1.5',
    gap: 'gap-1',
  },
  compact: {
    box: `min-h-7 text-xs ${COARSE_HEIGHT}`,
    num: 'w-7',
    ampm: `min-h-7 text-xs ${COARSE_HEIGHT}`,
    btn: cn(btnCls, 'px-0.5', COARSE_HEIGHT),
    pill: `min-w-6 px-1 ${COARSE_HEIGHT}`,
    gap: 'gap-0.5',
  },
}

export function TimeInput({
  value,
  onChange,
  id,
  label,
  disabled,
  className,
  use24h = false,
  size = 'sm',
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: TimeInputProps): React.JSX.Element {
  const sz = SIZE_STYLES[size]
  const spinnerCls = cn(spinnerBaseCls, sz.box)
  const numCls = cn(numBaseCls, sz.num)
  const hourRef = useRef<HTMLInputElement>(null)
  const minuteRef = useRef<HTMLInputElement>(null)
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  const parsed12 = !use24h ? parse12h(value) : { hour: 12, minute: 0, ampm: 'AM' as const }
  const parsedMil = use24h ? parseMilitary(value) : { hour: 0, minute: 0 }

  const hour = use24h ? parsedMil.hour : parsed12.hour
  const minute = use24h ? parsedMil.minute : parsed12.minute
  const ampm = parsed12.ampm

  // Free-type until blur/Enter. A step or commit drops the draft, so the parent decides what shows.
  const [hourDraft, setHourDraft] = useState<Draft>(null)
  const [minuteDraft, setMinuteDraft] = useState<Draft>(null)
  const hourStr = hourDraft?.text ?? hourText(hour, use24h)
  const minuteStr = minuteDraft?.text ?? pad2(minute)

  const stateRef = useRef({ hour, minute, ampm, use24h })
  useEffect(() => {
    stateRef.current = { hour, minute, ampm, use24h }
  })

  const hourLabel = label !== undefined ? `${label} hour` : 'Hour'
  const minuteLabel = label !== undefined ? `${label} minute` : 'Minute'

  function emit(h: number, m: number, period: 'AM' | 'PM'): void {
    onChangeRef.current(stateRef.current.use24h ? emitMilitary(h, m) : to24h(h, m, period))
  }

  // Only typed text is committed: a step or a focus leaves nothing for blur to send back.
  function commitHour(): void {
    setHourDraft(null)
    if (!hourDraft?.typed) return
    const s = stateRef.current
    const typed = readHour(hourDraft.text, s.ampm, s.use24h)
    if (typed !== null) emit(typed.hour, s.minute, typed.ampm)
  }

  function commitMinute(): void {
    setMinuteDraft(null)
    if (!minuteDraft?.typed) return
    const s = stateRef.current
    const typed = readMinute(minuteDraft.text)
    if (typed !== null) emit(s.hour, typed, s.ampm)
  }

  // Keys and wheel step from what the field shows.
  function stepHour(step: Step): void {
    const s = stateRef.current
    const from = readHour(hourStr, s.ampm, s.use24h) ?? s
    const next = s.use24h
      ? { hour: wrapStep(from.hour, step, 24), ampm: from.ampm }
      : stepHour12(from.hour, from.ampm, step)
    setHourDraft(null)
    emit(next.hour, s.minute, next.ampm)
  }

  function stepMinute(step: Step): void {
    const s = stateRef.current
    const next = wrapStep(readMinute(minuteStr) ?? s.minute, step, 60)
    setMinuteDraft(null)
    emit(s.hour, next, s.ampm)
  }

  const stepRef = useRef<{ hour: typeof stepHour; minute: typeof stepMinute }>(null)
  useEffect(() => {
    stepRef.current = { hour: stepHour, minute: stepMinute }
  })

  useEffect(() => {
    const hourEl = hourRef.current!
    const minEl = minuteRef.current!

    const handleHourWheel = (e: WheelEvent): void => {
      e.preventDefault()
      stepRef.current!.hour(e.deltaY < 0 ? 1 : -1)
    }

    const handleMinWheel = (e: WheelEvent): void => {
      e.preventDefault()
      stepRef.current!.minute(e.deltaY < 0 ? 1 : -1)
    }

    hourEl.addEventListener('wheel', handleHourWheel, { passive: false })
    minEl.addEventListener('wheel', handleMinWheel, { passive: false })

    return () => {
      hourEl.removeEventListener('wheel', handleHourWheel)
      minEl.removeEventListener('wheel', handleMinWheel)
    }
  }, [])

  function handleKey(
    e: React.KeyboardEvent,
    stepBy: (step: Step) => void,
    commit: () => void,
  ): void {
    if (e.key === 'Enter') commit()
    const step = keyStep(e)
    if (step === undefined) return
    e.preventDefault()
    stepBy(step)
  }

  return (
    <div
      // Wraps only when out of room (large text on a phone): AM/PM first, then the minutes.
      className={cn('flex flex-wrap items-center', sz.gap, className)}
      role={ariaLabelledBy === undefined ? undefined : 'group'}
      aria-labelledby={ariaLabelledBy}
    >
      {/* Hour and minute stay together while they fit. */}
      <div className={cn('flex flex-wrap items-center', sz.gap)}>
        <div className={spinnerCls}>
          <button
            type="button"
            aria-label="Decrement hour"
            disabled={disabled}
            onClick={() => {
              if (use24h) {
                onChange(emitMilitary(hour === 0 ? 23 : hour - 1, minute))
              } else {
                const next = decrementHour12(hour, ampm)
                onChange(to24h(next.hour, minute, next.ampm))
              }
            }}
            className={sz.btn}
          >
            −
          </button>
          <input
            ref={hourRef}
            id={id}
            type="text"
            inputMode="numeric"
            role="spinbutton"
            aria-valuemin={use24h ? 0 : 1}
            aria-valuemax={use24h ? 23 : 12}
            aria-valuenow={hour}
            value={hourStr}
            aria-label={hourLabel}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            disabled={disabled}
            onChange={(e) => setHourDraft({ text: e.target.value, typed: true })}
            onFocus={() => setHourDraft({ text: hourText(hour, use24h), typed: false })}
            onBlur={commitHour}
            onKeyDown={(e) => handleKey(e, stepHour, commitHour)}
            className={numCls}
          />
          <button
            type="button"
            aria-label="Increment hour"
            disabled={disabled}
            onClick={() => {
              if (use24h) {
                onChange(emitMilitary(hour === 23 ? 0 : hour + 1, minute))
              } else {
                const next = incrementHour12(hour, ampm)
                onChange(to24h(next.hour, minute, next.ampm))
              }
            }}
            className={sz.btn}
          >
            +
          </button>
        </div>

        <span className="text-xs text-muted-foreground" aria-hidden="true">
          :
        </span>

        {/* Minute */}
        <div className={spinnerCls}>
          <button
            type="button"
            aria-label="Decrement minute"
            disabled={disabled}
            onClick={() =>
              onChange(
                use24h
                  ? emitMilitary(hour, minute === 0 ? 59 : minute - 1)
                  : to24h(hour, minute === 0 ? 59 : minute - 1, ampm),
              )
            }
            className={sz.btn}
          >
            −
          </button>
          <input
            ref={minuteRef}
            type="text"
            inputMode="numeric"
            role="spinbutton"
            aria-valuemin={0}
            aria-valuemax={59}
            aria-valuenow={minute}
            value={minuteStr}
            aria-label={minuteLabel}
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
            disabled={disabled}
            onChange={(e) => setMinuteDraft({ text: e.target.value, typed: true })}
            onFocus={() => setMinuteDraft({ text: pad2(minute), typed: false })}
            onBlur={commitMinute}
            onKeyDown={(e) => handleKey(e, stepMinute, commitMinute)}
            className={numCls}
          />
          <button
            type="button"
            aria-label="Increment minute"
            disabled={disabled}
            onClick={() =>
              onChange(
                use24h
                  ? emitMilitary(hour, minute === 59 ? 0 : minute + 1)
                  : to24h(hour, minute === 59 ? 0 : minute + 1, ampm),
              )
            }
            className={sz.btn}
          >
            +
          </button>
        </div>
      </div>

      {/* AM/PM — 12h mode only */}
      {!use24h && (
        <div className={cn('flex overflow-hidden rounded border border-input', sz.ampm)}>
          <button
            type="button"
            aria-label="AM"
            aria-pressed={ampm === 'AM'}
            disabled={disabled}
            onClick={() => onChange(to24h(hour, minute, 'AM'))}
            className={cn(
              sz.pill,
              FORCED_PILL_FOCUS,
              'transition-colors disabled:pointer-events-none disabled:opacity-50',
              ampm === 'AM'
                ? `bg-primary text-primary-foreground ${FORCED_FILL} ${FORCED_FILL_INNER_FOCUS}`
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            AM
          </button>
          <button
            type="button"
            aria-label="PM"
            aria-pressed={ampm === 'PM'}
            disabled={disabled}
            onClick={() => onChange(to24h(hour, minute, 'PM'))}
            className={cn(
              sz.pill,
              FORCED_PILL_FOCUS,
              'transition-colors disabled:pointer-events-none disabled:opacity-50',
              ampm === 'PM'
                ? `bg-primary text-primary-foreground ${FORCED_FILL} ${FORCED_FILL_INNER_FOCUS}`
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            PM
          </button>
        </div>
      )}
    </div>
  )
}
