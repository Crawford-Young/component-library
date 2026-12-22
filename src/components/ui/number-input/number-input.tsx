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

// The wrapper rings on any focus within; the inset ring says which stepper has it.
const stepperCls = `px-3 ${COARSE_TARGET} text-muted-foreground hover:text-foreground disabled:pointer-events-none ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`

export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  ({ value, onChange, min, max, step = 1, disabled, allowEmpty, className, ...props }, ref) => {
    // `undefined` is only emitted on the allowEmpty arm (guarded at each call);
    // the cast reconciles the union's two onChange signatures for internal calls.
    const emit = onChange as (value: number | undefined) => void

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
      if (allowEmpty && e.target.value === '') {
        emit(undefined)
        return
      }
      const parsed = parseFloat(e.target.value)
      if (!isNaN(parsed)) emit(parsed)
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
          onClick={decrement}
          disabled={disabled || atMin}
          className={cn(stepperCls, 'rounded-l')}
        >
          −
        </button>
        <input
          ref={ref}
          type="number"
          value={value ?? ''}
          onChange={handleChange}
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
          onClick={increment}
          disabled={disabled || atMax}
          className={cn(stepperCls, 'rounded-r')}
        >
          +
        </button>
      </div>
    )
  },
)
NumberInput.displayName = 'NumberInput'
