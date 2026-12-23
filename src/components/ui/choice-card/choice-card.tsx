import * as React from 'react'
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'
import { Check } from 'lucide-react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { hasSlot } from '@/lib/has-slot'
import { cn } from '@/lib/utils'

export interface ChoiceCardProps extends Omit<
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>,
  'asChild' | 'children' | 'title'
> {
  /** What the option is; the first part of the card's accessible name. */
  readonly title: React.ReactNode
  /** Secondary line under the title, also part of the accessible name. */
  readonly description?: React.ReactNode
  /** Decorative icon before the text, hidden from assistive tech. */
  readonly icon?: React.ReactNode
}

/**
 * One option of a set, drawn as a card. Place it in a `RadioGroup`: it is a Radix radio item, so
 * the set is announced as one choice, arrow keys move it, and it submits with a form. For a set
 * where several can be on, use `ToggleGroup`.
 *
 * Selected is an accent border, a light tint and a check, never a solid accent fill, so a card
 * does not compete with the page's primary button. Every card reserves the border and the check's
 * box, so selecting moves nothing. The whole card is a button: slots take text-level elements
 * (`span`, `em`, `svg`), not blocks or controls.
 */
export const ChoiceCard = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Item>,
  ChoiceCardProps
>(({ className, title, description, icon, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    className={cn(
      'group/choice flex w-full items-start gap-3 rounded-xl border-2 border-input p-4 text-left',
      'text-sm text-foreground ring-offset-background transition-colors',
      // Only a card that can still be picked: on a selected one the fill would replace the tint.
      '[@media(hover:hover)]:data-[state=unchecked]:enabled:hover:bg-surface-raised/50',
      'data-[state=checked]:border-accent-text data-[state=checked]:bg-accent-subtle/40',
      // Forced colours drop the fill and give every border one colour.
      'forced-colors:data-[state=checked]:border-[color:Highlight]',
      `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
      'disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {...props}
  >
    {hasSlot(icon) && (
      <span
        data-slot="icon"
        aria-hidden="true"
        className="flex size-5 shrink-0 items-center justify-center text-muted-foreground group-data-[state=checked]/choice:text-accent-text [&>svg]:size-full"
      >
        {icon}
      </span>
    )}
    <span className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="font-medium">{title}</span>
      {hasSlot(description) && (
        <span
          data-slot="description"
          // Muted text drops under 4.5:1 on the light tint over surface-raised.
          className="text-muted-foreground group-data-[state=checked]/choice:text-foreground"
        >
          {description}
        </span>
      )}
    </span>
    <span
      data-slot="indicator"
      aria-hidden="true"
      className="flex size-5 shrink-0 items-center justify-center text-accent-text"
    >
      <RadioGroupPrimitive.Indicator asChild>
        <Check className="size-5" strokeWidth={2.5} />
      </RadioGroupPrimitive.Indicator>
    </span>
  </RadioGroupPrimitive.Item>
))
ChoiceCard.displayName = 'ChoiceCard'
