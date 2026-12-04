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
  /** Names the field group (`role="group"`) from a visible label element. */
  readonly 'aria-labelledby'?: string
  /** Forwarded to both time inputs. */
  readonly 'aria-invalid'?: React.AriaAttributes['aria-invalid']
  /** Set on the field group and both time inputs, e.g. the id of an error message. */
  readonly 'aria-describedby'?: string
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
}: TaskTimeFieldsProps): React.JSX.Element {
  const startTimeId = React.useId()
  const endTimeId = React.useId()
  const dateId = React.useId()

  return (
    <div
      className="flex flex-col gap-4"
      role={ariaLabelledBy === undefined && ariaDescribedBy === undefined ? undefined : 'group'}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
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
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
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
            aria-invalid={ariaInvalid}
            aria-describedby={ariaDescribedBy}
          />
        </div>
      </div>
    </div>
  )
}

TaskTimeFields.displayName = 'TaskTimeFields'
