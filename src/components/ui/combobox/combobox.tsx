import * as React from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'

interface ComboboxOption {
  value: string
  label: string
}

interface ComboboxOptionState {
  readonly selected: boolean
}

interface ComboboxProps {
  options: ComboboxOption[]
  value?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  className?: string
  disabled?: boolean
  renderOption?: (option: ComboboxOption, state: ComboboxOptionState) => React.ReactNode
  /** Set on the trigger, so a `<label htmlFor>` can name it. */
  id?: string
  /** Names the trigger; the shown value is appended, so it is still announced. */
  'aria-label'?: string
  /** Names the trigger from other elements, followed by the shown value. Wins over `aria-label`. */
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: React.AriaAttributes['aria-invalid']
}

const Combobox = React.forwardRef<HTMLButtonElement, ComboboxProps>(function Combobox(
  {
    options,
    value,
    onValueChange,
    placeholder = 'Select option…',
    searchPlaceholder = 'Search…',
    emptyText = 'No option found.',
    className,
    disabled,
    renderOption,
    id,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
  },
  ref,
) {
  const [open, setOpen] = React.useState(false)
  const generatedId = React.useId()
  const valueId = `${generatedId}value`
  const triggerId = id ?? generatedId
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  React.useImperativeHandle(ref, () => triggerRef.current!, [])
  // A `<label>` replaces the button's content as its name, so the value moves to the description.
  const [hasLabel, setHasLabel] = React.useState(false)
  React.useEffect(() => {
    setHasLabel(triggerRef.current!.labels.length > 0)
  }, [id])
  const [internalValue, setInternalValue] = React.useState(value ?? '')

  const controlled = value !== undefined
  const currentValue = controlled ? value : internalValue

  const selectedLabel = options.find((opt) => opt.value === currentValue)?.label
  const shown = selectedLabel ?? placeholder
  const valueIsDescribed = hasLabel && ariaLabel === undefined && ariaLabelledBy === undefined
  const describedBy = [ariaDescribedBy, valueIsDescribed ? valueId : undefined]
    .filter(Boolean)
    .join(' ')

  const handleSelect = (selectedValue: string) => {
    const next = selectedValue === currentValue ? '' : selectedValue
    if (!controlled) setInternalValue(next)
    onValueChange?.(next)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/* ARIA 1.2 deprecates aria-invalid on a button, but a form marks this trigger. */}
        {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
        <button
          ref={triggerRef}
          type="button"
          id={triggerId}
          aria-label={
            ariaLabel === undefined || ariaLabelledBy !== undefined
              ? undefined
              : `${ariaLabel}, ${shown}`
          }
          aria-labelledby={
            ariaLabelledBy === undefined ? undefined : `${ariaLabelledBy} ${triggerId}`
          }
          aria-describedby={describedBy || undefined}
          aria-invalid={ariaInvalid}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            'inline-flex w-[200px] items-center justify-between rounded border border-input bg-background px-3 py-2 text-sm',
            'ring-offset-background transition-colors',
            'hover:bg-accent hover:text-accent-foreground',
            `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
            'disabled:cursor-not-allowed disabled:opacity-50',
            !currentValue && 'text-muted-foreground',
            className,
          )}
        >
          <span id={valueId}>{shown}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        {/* cmdk highlights the first item unless told where to start. */}
        <Command defaultValue={selectedLabel === undefined ? undefined : currentValue}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem key={opt.value} value={opt.value} onSelect={handleSelect}>
                  {renderOption !== undefined ? (
                    renderOption(opt, { selected: currentValue === opt.value })
                  ) : (
                    <>
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          currentValue === opt.value ? 'opacity-100' : 'opacity-0',
                        )}
                      />
                      {opt.label}
                    </>
                  )}
                  {/* aria-selected is cmdk's highlight, so the choice is said in the name. */}
                  {currentValue === opt.value && <span className="sr-only">, selected</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
Combobox.displayName = 'Combobox'

export { Combobox }
export type { ComboboxOption, ComboboxProps, ComboboxOptionState }
