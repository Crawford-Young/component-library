import * as React from 'react'
import { DayPicker, labelDayButton, type DateRange } from 'react-day-picker'
import { format } from 'date-fns'
import { CalendarIcon, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { ANY_FOCUS_OUTLINE, FOCUS_BANDS, FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_FILL, FORCED_FILL_CHILD, FORCED_FILL_INNER_FOCUS } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

// ─── Calendar ────────────────────────────────────────────────────────────────

type CalendarProps = React.ComponentProps<typeof DayPicker>

const navBtn = cn(
  'inline-flex h-7 w-7 items-center justify-center rounded-md',
  'text-muted-foreground transition-colors',
  'hover:bg-item-hover hover:text-foreground',
  `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
  'disabled:pointer-events-none disabled:opacity-30',
)

type DropdownProps =
  React.ComponentProps<typeof DayPicker> extends {
    components?: { Dropdown?: infer D }
  }
    ? D extends React.ComponentType<infer P>
      ? P
      : never
    : never

const CalendarDropdown = ({
  options,
  value,
  onChange,
  disabled,
  'aria-label': ariaLabel,
}: DropdownProps) => {
  const [open, setOpen] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  const selected = options?.find((o) => o.value === value)

  React.useEffect(() => {
    if (!open) return
    const handle = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [open])

  React.useEffect(() => {
    if (open && listRef.current) {
      const selectedEl = listRef.current.querySelector('[aria-current="true"]')
      selectedEl?.scrollIntoView({ block: 'nearest' })
    }
  }, [open])

  const handleSelect = (val: number) => {
    onChange?.({ target: { value: String(val) } } as React.ChangeEvent<HTMLSelectElement>)
    setOpen(false)
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        // Starts with the visible value, so speech input can say what it sees (WCAG 2.5.3).
        aria-label={[selected?.label, ariaLabel].filter(Boolean).join(', ')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex items-center gap-1 rounded px-1 py-0',
          'text-sm font-semibold text-foreground cursor-pointer',
          'transition-colors hover:text-accent-text',
          `${ANY_FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
          'disabled:opacity-50 disabled:pointer-events-none',
        )}
      >
        {selected?.label}
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          ref={listRef}
          className={cn(
            'absolute z-50 top-full mt-1 min-w-[7rem] max-h-52 overflow-y-auto',
            'bg-surface border border-border rounded-md shadow-lg p-1',
            'dark:[color-scheme:dark]',
          )}
        >
          {options?.map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={opt.disabled}
              aria-current={opt.value === value ? 'true' : undefined}
              onClick={() => handleSelect(opt.value)}
              className={cn(
                'w-full text-left px-2 py-1.5 text-sm rounded-sm transition-colors',
                'disabled:opacity-30 disabled:pointer-events-none',
                // Inside the row (the list scrolls, so it clips) and legible on the selected fill.
                FOCUS_BANDS,
                opt.value === value
                  ? `bg-accent text-accent-foreground font-medium hover:bg-accent-hover hover:text-accent-hover-foreground ${FORCED_FILL} ${FORCED_FILL_INNER_FOCUS}`
                  : 'hover:bg-item-hover',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * The day name (the locale's own when it brings one) without the English ordinal: "January 21st"
 * does not contain the "21" the button shows as a word, which breaks speech input (WCAG 2.5.3).
 */
const dayButtonName = (locale: CalendarProps['locale']): typeof labelDayButton => {
  const own = locale?.labels?.labelDayButton
  const name = typeof own === 'function' ? own : labelDayButton
  return (...args) => name(...args).replace(/(\d)(?:st|nd|rd|th)\b/, '$1')
}

const Calendar = ({
  className,
  classNames,
  components,
  labels,
  locale,
  showOutsideDays = true,
  ...props
}: CalendarProps) => (
  <DayPicker
    showOutsideDays={showOutsideDays}
    navLayout="around"
    locale={locale}
    labels={{ labelDayButton: dayButtonName(locale), ...labels }}
    className={cn('p-3', className)}
    classNames={{
      months: 'flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0',
      month: 'relative flex flex-col gap-3',
      month_caption: 'relative h-9 flex justify-center items-center px-8',
      dropdowns: 'flex items-center gap-1',
      button_previous: cn(navBtn, 'absolute left-0 top-1 z-10'),
      button_next: cn(navBtn, 'absolute right-0 top-1 z-10'),
      month_grid: 'w-full border-collapse space-y-1',
      weekdays: 'flex mb-1',
      weekday:
        'w-9 text-center text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground py-1',
      week: 'flex w-full',
      day: cn(
        'h-9 w-9 text-center text-sm p-0 relative',
        'focus-within:relative focus-within:z-20',
      ),
      day_button: cn(
        'h-9 w-9 flex items-center justify-center rounded-md',
        'text-sm font-normal transition-colors',
        'hover:bg-item-hover hover:text-foreground',
        `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
        'aria-selected:opacity-100',
        FORCED_FILL_CHILD,
      ),
      selected: `bg-accent text-accent-foreground hover:bg-accent-hover hover:text-accent-hover-foreground rounded-md font-medium ${FORCED_FILL}`,
      // Gated on aria-selected: a selected today keeps the selected fill's own text colour.
      today: 'font-semibold [&:not([aria-selected])]:text-accent-text',
      outside: '[&:not([aria-selected])]:text-muted-foreground',
      disabled: 'opacity-30 pointer-events-none',
      // Forced colours: a band top and bottom, joining the filled ends. The cell also has `selected`.
      range_middle:
        'aria-selected:bg-accent-subtle aria-selected:text-accent-subtle-foreground rounded-none forced-colors:aria-selected:bg-[color:Canvas] forced-colors:aria-selected:text-[color:CanvasText] forced-colors:aria-selected:shadow-[inset_0_2px_0_0_Highlight,inset_0_-2px_0_0_Highlight]',
      range_start: 'rounded-l-md rounded-r-none',
      range_end: 'rounded-r-md rounded-l-none',
      hidden: 'invisible',
      ...classNames,
    }}
    components={{
      Chevron: ({ orientation, className: cls, ...rest }) => {
        if (orientation === 'left') return <ChevronLeft className={cn('h-4 w-4', cls)} {...rest} />
        return <ChevronRight className={cn('h-4 w-4', cls)} {...rest} />
      },
      Dropdown: CalendarDropdown,
      ...components,
    }}
    {...props}
  />
)
Calendar.displayName = 'Calendar'

// ─── DatePicker ───────────────────────────────────────────────────────────────

/** Never larger than the room Radix measured beside the trigger; the rest scrolls. */
const PICKER_CONTENT =
  'w-auto max-h-[var(--radix-popover-content-available-height)] max-w-[var(--radix-popover-content-available-width)] overflow-auto p-0'

export interface DatePickerTriggerContext {
  readonly id?: string
  readonly value?: Date
  readonly label: string
  readonly open: boolean
  readonly disabled?: boolean
}

interface DatePickerProps {
  id?: string
  value?: Date
  /**
   * The month the calendar opens on. Default: the month of `value`, else today's. Read as the
   * calendar mounts, and kept within `fromYear`..`toYear`.
   */
  defaultMonth?: Date
  onValueChange?: (date: Date | undefined) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  captionLayout?: React.ComponentProps<typeof DayPicker>['captionLayout']
  fromYear?: number
  toYear?: number
  renderTrigger?: (ctx: DatePickerTriggerContext) => React.ReactElement
  calendarClassNames?: CalendarProps['classNames']
  calendarComponents?: CalendarProps['components']
}

const DatePicker = ({
  id,
  value,
  defaultMonth,
  onValueChange,
  placeholder = 'Pick a date',
  className,
  disabled,
  captionLayout = 'dropdown',
  fromYear = new Date().getFullYear() - 100,
  toYear = new Date().getFullYear() + 10,
  renderTrigger,
  calendarClassNames,
  calendarComponents,
}: DatePickerProps) => {
  const [open, setOpen] = React.useState(false)
  const label = value ? format(value, 'MMMM d, yyyy') : placeholder

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {renderTrigger !== undefined ? (
          renderTrigger({ id, value, label, open, disabled })
        ) : (
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-label={label}
            className={cn(
              'inline-flex min-w-[176px] items-center gap-2 rounded-md border border-input bg-surface px-3 py-2 text-sm',
              'ring-offset-background transition-colors',
              'hover:bg-item-hover',
              `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
              'disabled:cursor-not-allowed disabled:opacity-50',
              className,
            )}
          >
            <CalendarIcon className="h-4 w-4 shrink-0 text-accent-text" />
            <span className={cn('flex-1 text-left', !value && 'text-muted-foreground')}>
              {label}
            </span>
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent aria-label="Choose a date" className={PICKER_CONTENT} align="center">
        <Calendar
          mode="single"
          selected={value}
          defaultMonth={defaultMonth ?? value}
          onSelect={(day) => {
            onValueChange?.(day)
            setOpen(false)
          }}
          captionLayout={captionLayout}
          startMonth={new Date(fromYear, 0, 1)}
          endMonth={new Date(toYear, 11, 31)}
          classNames={calendarClassNames}
          components={calendarComponents}
        />
      </PopoverContent>
    </Popover>
  )
}
DatePicker.displayName = 'DatePicker'

// ─── DateRangePicker ──────────────────────────────────────────────────────────

export interface DateRangePickerTriggerContext {
  readonly value?: DateRange
  readonly label: string
  readonly open: boolean
  readonly disabled?: boolean
}

interface DateRangePickerProps {
  value?: DateRange
  /**
   * The month the calendar opens on. Default: the month of `value.from`, else today's. Read as the
   * calendar mounts, and kept within `fromYear`..`toYear`.
   */
  defaultMonth?: Date
  onValueChange?: (range: DateRange | undefined) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  captionLayout?: React.ComponentProps<typeof DayPicker>['captionLayout']
  fromYear?: number
  toYear?: number
  renderTrigger?: (ctx: DateRangePickerTriggerContext) => React.ReactElement
  calendarClassNames?: CalendarProps['classNames']
  calendarComponents?: CalendarProps['components']
}

const DateRangePicker = ({
  value,
  defaultMonth,
  onValueChange,
  placeholder = 'Pick a date range',
  className,
  disabled,
  captionLayout = 'dropdown',
  fromYear = new Date().getFullYear() - 100,
  toYear = new Date().getFullYear() + 10,
  renderTrigger,
  calendarClassNames,
  calendarComponents,
}: DateRangePickerProps) => {
  const [open, setOpen] = React.useState(false)

  const label = React.useMemo(() => {
    if (!value?.from) return placeholder
    if (!value.to) return format(value.from, 'MMMM d, yyyy')
    return `${format(value.from, 'MMMM d, yyyy')} – ${format(value.to, 'MMMM d, yyyy')}`
  }, [value, placeholder])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {renderTrigger !== undefined ? (
          renderTrigger({ value, label, open, disabled })
        ) : (
          <button
            type="button"
            disabled={disabled}
            aria-label={label}
            className={cn(
              'inline-flex min-w-[220px] items-center gap-2 rounded-md border border-input bg-surface px-3 py-2 text-sm',
              'ring-offset-background transition-colors',
              'hover:bg-item-hover',
              `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
              'disabled:cursor-not-allowed disabled:opacity-50',
              className,
            )}
          >
            <CalendarIcon className="h-4 w-4 shrink-0 text-accent-text" />
            <span className={cn('flex-1 text-left', !value?.from && 'text-muted-foreground')}>
              {label}
            </span>
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent aria-label="Choose a date range" className={PICKER_CONTENT} align="center">
        <Calendar
          mode="range"
          selected={value}
          defaultMonth={defaultMonth ?? value?.from}
          onSelect={onValueChange}
          numberOfMonths={2}
          captionLayout={captionLayout}
          startMonth={new Date(fromYear, 0, 1)}
          endMonth={new Date(toYear, 11, 31)}
          classNames={calendarClassNames}
          components={calendarComponents}
        />
      </PopoverContent>
    </Popover>
  )
}
DateRangePicker.displayName = 'DateRangePicker'

export { Calendar, DatePicker, DateRangePicker }
export type { DateRange }
