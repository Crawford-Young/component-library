import * as React from 'react'
import { cn } from '@/lib/utils'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { ANY_FOCUS_OUTLINE, FOCUS_OUTLINE } from '@/lib/focus'

interface NumberInputBaseProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'type' | 'value'
> {
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  className?: string
}

export type NumberInputProps = NumberInputBaseProps &
  (
    | { allowEmpty?: false; value: number; onChange: (value: number) => void }
    | { allowEmpty: true; value: number | undefined; onChange: (value: number | undefined) => void }
  )

const parseDraft = (draft: string): number | undefined =>
  draft === '' ? undefined : parseFloat(draft)

// The wrapper rings on any focus within; the inset ring says which stepper has it.
const stepperCls = `px-3 ${COARSE_TARGET} text-muted-foreground hover:text-foreground disabled:pointer-events-none aria-disabled:pointer-events-none forced-colors:aria-disabled:text-[color:GrayText] ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`

export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  (
    { value, onChange, min, max, step = 1, disabled, allowEmpty, className, onBlur, ...props },
    ref,
  ) => {
    // `undefined` is only emitted on the allowEmpty arm (guarded at each call);
    // the cast reconciles the union's two onChange signatures for internal calls.
    const emit = onChange as (value: number | undefined) => void

    // What is being typed: a controlled number can't hold an empty or half-typed field.
    // `sent` is the number last emitted from it, until the parent's answer has been checked.
    const [draft, setDraft] = React.useState<{
      readonly text: string
      readonly sent?: { readonly value: number | undefined }
    } | null>(null)
    const [seenValue, setSeenValue] = React.useState(value)
    if (!Object.is(seenValue, value)) {
      setSeenValue(value)
      // A value other than the typed one came from outside: show it.
      if (draft !== null && !Object.is(parseDraft(draft.text), value)) setDraft(null)
    }
    // Rendered with the parent's answer: one that kept its own value shows it at once.
    if (draft?.sent && !Object.is(draft.sent.value, value)) setDraft(null)

    const decrement = () => {
      if (value === undefined) {
        emit(min ?? 0)
        return
      }
      const next = value - step
      emit(min !== undefined ? Math.max(next, min) : next)
    }

    const increment = () => {
      if (value === undefined) {
        emit(min ?? 0)
        return
      }
      const next = value + step
      emit(max !== undefined ? Math.min(next, max) : next)
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const text = e.target.value
      const parsed = parseDraft(text)
      // Empty without allowEmpty, or half typed ("-"): nothing to send, so the text stays.
      const sends = text === '' ? allowEmpty : !Number.isNaN(parsed)
      setDraft({ text, sent: sends ? { value: parsed } : undefined })
      if (sends) emit(parsed)
    }

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      if (draft !== null) {
        setDraft(null)
        // Clamped only now: on the way to 25, a minimum of 10 must let 2 through.
        if (value !== undefined) {
          const clamped = Math.min(Math.max(value, min ?? -Infinity), max ?? Infinity)
          if (clamped !== value) emit(clamped)
        }
      }
      onBlur?.(e)
    }

    const atMin = min !== undefined && value !== undefined && value <= min
    const atMax = max !== undefined && value !== undefined && value >= max

    return (
      <div
        className={cn(
          // 44px steppers plus the wrapper's own border, and 46px between them for the value.
          '[@media(pointer:coarse)]:min-h-11.5 [@media(pointer:coarse)]:min-w-34',
          'flex h-10 rounded border border-input bg-background text-sm ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
          disabled && 'cursor-not-allowed opacity-50',
          className,
        )}
      >
        <button
          type="button"
          aria-label="Decrement"
          onClick={atMin ? undefined : decrement}
          disabled={disabled}
          // Not `disabled` at a limit, which would drop the focus of whoever just pressed it.
          aria-disabled={atMin || undefined}
          className={cn(stepperCls, 'rounded-l')}
        >
          −
        </button>
        <input
          ref={ref}
          type="number"
          value={draft?.text ?? value ?? ''}
          onChange={handleChange}
          onBlur={handleBlur}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          className={`w-full bg-transparent text-center tabular-nums ${ANY_FOCUS_OUTLINE} disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
          {...props}
        />
        <button
          type="button"
          aria-label="Increment"
          onClick={atMax ? undefined : increment}
          disabled={disabled}
          aria-disabled={atMax || undefined}
          className={cn(stepperCls, 'rounded-r')}
        >
          +
        </button>
      </div>
    )
  },
)
NumberInput.displayName = 'NumberInput'
