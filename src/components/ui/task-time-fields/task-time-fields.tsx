import * as React from 'react'
import { DatePicker } from '@/components/ui/date-picker'
import { Label } from '@/components/ui/label'
import { TimeInput } from '@/components/ui/time-input'

// ─── Props ────────────────────────────────────────────────────────────────────

export interface TaskTimeFieldsProps {
  readonly date: Date | undefined
  readonly onDateChange: (d: Date | undefined) => void
  readonly startTime: string
  readonly onStartTimeChange: (t: string) => void
  readonly endTime: string
  readonly onEndTimeChange: (t: string) => void
  readonly showDate?: boolean
  /** Display times as 24-hour (HH:MM) instead of 12-hour with an AM/PM toggle. */
  readonly use24h?: boolean
  /**
   * Names the fields from a visible label element. Only then is the wrapper a `role="group"`:
   * an unnamed group tells a screen reader nothing.
   */
  readonly 'aria-labelledby'?: string
  /** Forwarded to both time inputs, or to the one `invalidField` picks. */
  readonly 'aria-invalid'?: React.AriaAttributes['aria-invalid']
  /**
   * Forwarded like `aria-invalid`, e.g. the id of an error message. Never set on the wrapper,
   * which would read the message a second time.
   */
  readonly 'aria-describedby'?: string
  /**
   * Which time the error is about: only that input gets `aria-invalid` / `aria-describedby`, which
   * you still pass. Omitted, both inputs get them.
   */
  readonly invalidField?: 'start' | 'end'
}

// ─── Component ────────────────────────────────────────────────────────────────

export function TaskTimeFields({
  date,
  onDateChange,
  startTime,
  onStartTimeChange,
  endTime,
  onEndTimeChange,
  showDate = true,
  use24h = false,
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  invalidField,
}: TaskTimeFieldsProps): React.JSX.Element {
  const startTimeId = React.useId()
  const endTimeId = React.useId()
  const dateId = React.useId()
  const errorProps = (field: 'start' | 'end') =>
    invalidField === undefined || invalidField === field
      ? { 'aria-invalid': ariaInvalid, 'aria-describedby': ariaDescribedBy }
      : {}

  return (
    <div
      className="flex flex-col gap-4"
      role={ariaLabelledBy ? 'group' : undefined}
      aria-labelledby={ariaLabelledBy || undefined}
    >
      {showDate && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={dateId}>Date</Label>
          <DatePicker
            id={dateId}
            value={date}
            onValueChange={onDateChange}
            placeholder="Pick a date"
          />
        </div>
      )}

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={startTimeId}>Start time</Label>
          <TimeInput
            id={startTimeId}
            label="Start time"
            value={startTime}
            onChange={onStartTimeChange}
            use24h={use24h}
            size="md"
            {...errorProps('start')}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={endTimeId}>End time</Label>
          <TimeInput
            id={endTimeId}
            label="End time"
            value={endTime}
            onChange={onEndTimeChange}
            use24h={use24h}
            size="md"
            {...errorProps('end')}
          />
        </div>
      </div>
    </div>
  )
}

TaskTimeFields.displayName = 'TaskTimeFields'
