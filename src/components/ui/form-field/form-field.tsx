import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'
import { Label } from '@/components/ui/label'
import { useIsomorphicLayoutEffect } from '@/lib/use-isomorphic-layout-effect'

/** The ids of the parts that are showing, which the control points at. */
interface FieldParts {
  readonly description: ReadonlyArray<string>
  readonly message: ReadonlyArray<string>
}

interface FormFieldContextValue {
  readonly id: string
  readonly parts: FieldParts
  readonly setParts: React.Dispatch<React.SetStateAction<FieldParts>>
}

const FormFieldContext = React.createContext<FormFieldContextValue | null>(null)

function useFormField(): FormFieldContextValue {
  const ctx = React.useContext(FormFieldContext)
  if (!ctx) throw new Error('useFormField must be used within <FormField>')
  return ctx
}

/** Tells the field that a part is showing; returns the id to put on it. */
function useFieldPart(part: keyof FieldParts, shown: boolean, ownId?: string): string | undefined {
  const setParts = React.useContext(FormFieldContext)?.setParts
  const generated = React.useId()
  const id = ownId ?? generated
  useIsomorphicLayoutEffect(() => {
    if (!setParts || !shown) return
    setParts((parts) => ({ ...parts, [part]: [...parts[part], id] }))
    return () =>
      setParts((parts) => ({ ...parts, [part]: parts[part].filter((other) => other !== id) }))
  }, [setParts, part, shown, id])
  return id
}

const FormField = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => {
    const id = React.useId()
    const [parts, setParts] = React.useState<FieldParts>({ description: [], message: [] })
    return (
      <FormFieldContext.Provider value={{ id, parts, setParts }}>
        {/* Tailwind 3's space-y-2, spelled out: Tailwind 4's puts the margin under the inline
            label, which drops it, and a grid gap would blockify the label out of its line box. */}
        <div
          ref={ref}
          className={cn('[&>:not([hidden])~:not([hidden])]:mt-2', className)}
          {...props}
        >
          {children}
        </div>
      </FormFieldContext.Provider>
    )
  },
)
FormField.displayName = 'FormField'

const FormLabel = React.forwardRef<
  React.ElementRef<typeof Label>,
  React.ComponentPropsWithoutRef<typeof Label>
>(({ ...props }, ref) => {
  const { id } = useFormField()
  return <Label ref={ref} htmlFor={id} {...props} />
})
FormLabel.displayName = 'FormLabel'

/**
 * Gives its child the field's id, points `aria-describedby` at the description and message that are
 * showing (after the caller's own), and sets `aria-invalid` while there is a message, unless the
 * caller sets it.
 */
const FormControl = React.forwardRef<
  React.ElementRef<typeof Slot>,
  React.ComponentPropsWithoutRef<typeof Slot>
>(({ children, ...props }, ref) => {
  const { id, parts } = useFormField()
  // Read off the child and written back to it: a child's own props win over the Slot's.
  const own = React.isValidElement<React.AriaAttributes>(children) ? children.props : {}
  const describedBy =
    [own['aria-describedby'], props['aria-describedby'], ...parts.description, ...parts.message]
      .filter(Boolean)
      .join(' ') || undefined
  const invalid =
    own['aria-invalid'] ?? props['aria-invalid'] ?? (parts.message.length > 0 ? true : undefined)
  const aria = { 'aria-describedby': describedBy, 'aria-invalid': invalid }
  return (
    <Slot ref={ref} id={id} {...props} aria-invalid={invalid}>
      {React.isValidElement<React.AriaAttributes>(children)
        ? React.cloneElement(children, aria)
        : children}
    </Slot>
  )
})
FormControl.displayName = 'FormControl'

const FormDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, id, ...props }, ref) => {
  const partId = useFieldPart('description', Boolean(children), id)
  if (!children) return null
  return (
    <p ref={ref} id={partId} className={cn('text-sm text-muted-foreground', className)} {...props}>
      {children}
    </p>
  )
})
FormDescription.displayName = 'FormDescription'

/** The field's error. It is an alert, so it is announced when it appears. */
const FormMessage = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, id, ...props }, ref) => {
  const partId = useFieldPart('message', Boolean(children), id)
  if (!children) return null
  return (
    <p
      ref={ref}
      id={partId}
      role="alert"
      className={cn('text-sm text-destructive-text font-medium', className)}
      {...props}
    >
      {children}
    </p>
  )
})
FormMessage.displayName = 'FormMessage'

export { FormField, FormLabel, FormControl, FormDescription, FormMessage }
