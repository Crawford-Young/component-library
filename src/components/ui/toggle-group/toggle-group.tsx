import * as React from 'react'
import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group'
import { type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { toggleVariants } from '@/components/ui/toggle'

interface ToggleGroupContextValue extends VariantProps<typeof toggleVariants> {
  readonly disallowDeselect: boolean
}

const ToggleGroupContext = React.createContext<ToggleGroupContextValue>({
  variant: 'default',
  size: 'default',
  disallowDeselect: false,
})

interface SingleSelection {
  readonly type: 'single'
  /**
   * Pressing the selected item does nothing, so a selection can be changed but not cleared:
   * `onValueChange` is never called with `''`. The group may still start with nothing selected.
   */
  readonly disallowDeselect?: boolean
}

interface MultipleSelection {
  readonly type: 'multiple'
  readonly disallowDeselect?: never
}

type ToggleGroupProps = React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Root> &
  VariantProps<typeof toggleVariants> &
  (SingleSelection | MultipleSelection)

/**
 * Roles follow Radix 1.2 (#195): `type="single"` renders a `radiogroup` of `radio` items
 * (`aria-checked`); `type="multiple"` renders a `toolbar` of buttons (`aria-pressed`). Give the
 * root an `aria-label` so the group is named.
 */
const ToggleGroup = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Root>,
  ToggleGroupProps
>(
  (
    {
      className,
      variant = 'default',
      size = 'default',
      disallowDeselect = false,
      children,
      ...props
    },
    ref,
  ) => (
    <ToggleGroupPrimitive.Root
      ref={ref}
      className={cn(
        'flex items-center justify-center gap-1',
        props.orientation === 'vertical' && 'flex-col items-stretch',
        className,
      )}
      // Radix 1.2 sets only data-orientation; radiogroup and toolbar both take aria-orientation.
      aria-orientation={props.orientation}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size, disallowDeselect }}>
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  ),
)
ToggleGroup.displayName = 'ToggleGroup'

type ToggleGroupItemProps = React.ComponentPropsWithoutRef<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants>

const ToggleGroupItem = React.forwardRef<
  React.ElementRef<typeof ToggleGroupPrimitive.Item>,
  ToggleGroupItemProps
>(({ className, variant, size, onClick, ...props }, ref) => {
  const ctx = React.useContext(ToggleGroupContext)
  return (
    <ToggleGroupPrimitive.Item
      ref={ref}
      className={cn(
        toggleVariants({
          variant: variant ?? ctx.variant,
          size: size ?? ctx.size,
          className,
        }),
      )}
      onClick={(event) => {
        onClick?.(event)
        // Radix skips its own toggle when the click is already prevented. Not `data-state`: a
        // `TooltipTrigger asChild` around the item overwrites that with the tooltip's own.
        if (ctx.disallowDeselect && event.currentTarget.getAttribute('aria-checked') === 'true') {
          event.preventDefault()
        }
      }}
      {...props}
    />
  )
})
ToggleGroupItem.displayName = 'ToggleGroupItem'

export { ToggleGroup, ToggleGroupItem }
