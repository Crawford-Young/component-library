'use client'
import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { Menu, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

/*
 * A site header's phone menu: a full-screen dialog of links behind a menu button. The Sheet parts
 * bring the focus trap, focus return, scroll lock and Escape. Below `md` only: the trigger and the
 * menu are `md:hidden`, and an open menu closes when the viewport reaches `md`, since a modal
 * nobody can see would leave the page locked.
 */

/** Tailwind's `md`, matching the `md:hidden` classes below. */
const DESKTOP_QUERY = '(min-width: 48rem)'

interface MobileNavContextValue {
  readonly setOpen: (open: boolean) => void
  readonly triggerRef: React.RefObject<HTMLButtonElement | null>
}

const MobileNavContext = React.createContext<MobileNavContextValue>({
  setOpen: () => undefined,
  triggerRef: React.createRef(),
})

export interface MobileNavProps {
  /** Controlled open state; pair it with `onOpenChange`. */
  readonly open?: boolean
  readonly defaultOpen?: boolean
  /** Also fires when the menu closes itself: a chosen link, Back / Forward, or reaching `md`. */
  readonly onOpenChange?: (open: boolean) => void
  /** A `MobileNavTrigger` and a `MobileNavContent`. */
  readonly children: React.ReactNode
}

/** A site header's menu for phones. Hidden at `md` and up, where the header shows its links. */
export function MobileNav({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  children,
}: MobileNavProps): React.JSX.Element {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const open = openProp ?? uncontrolledOpen
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const setOpen = React.useCallback(
    (next: boolean): void => {
      setUncontrolledOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange],
  )
  const context = React.useMemo(() => ({ setOpen, triggerRef }), [setOpen])

  React.useEffect(() => {
    if (!open) return
    const close = (): void => setOpen(false)
    // Back and Forward (Android's back gesture too) change the page without a click in the menu.
    window.addEventListener('popstate', close)
    // jsdom (a common consumer test env) has no matchMedia
    const desktop =
      typeof window.matchMedia === 'function' ? window.matchMedia(DESKTOP_QUERY) : undefined
    const closeOnDesktop = (): void => {
      if (desktop?.matches) close()
    }
    closeOnDesktop()
    desktop?.addEventListener('change', closeOnDesktop)
    return () => {
      window.removeEventListener('popstate', close)
      desktop?.removeEventListener('change', closeOnDesktop)
    }
  }, [open, setOpen])

  return (
    <MobileNavContext.Provider value={context}>
      <Sheet open={open} onOpenChange={setOpen}>
        {children}
      </Sheet>
    </MobileNavContext.Provider>
  )
}

export interface MobileNavTriggerProps extends React.ComponentPropsWithoutRef<'button'> {
  /** Default "Open menu". */
  readonly 'aria-label'?: string
  /** Replaces the menu icon. */
  readonly children?: React.ReactNode
}

/** The 44px menu button. Focus returns to it when the menu closes. */
export const MobileNavTrigger = React.forwardRef<HTMLButtonElement, MobileNavTriggerProps>(
  ({ 'aria-label': ariaLabel = 'Open menu', className, children, ...props }, ref) => {
    const { triggerRef } = React.useContext(MobileNavContext)
    return (
      <SheetTrigger asChild ref={triggerRef}>
        <Button
          ref={ref}
          variant="ghost"
          size="icon"
          aria-label={ariaLabel}
          className={cn('size-11 shrink-0 md:hidden', className)}
          {...props}
        >
          {children ?? <Menu className="size-5" aria-hidden="true" />}
        </Button>
      </SheetTrigger>
    )
  },
)
MobileNavTrigger.displayName = 'MobileNavTrigger'

export interface MobileNavContentProps extends Omit<
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
  'title' | 'asChild' | 'forceMount'
> {
  /** Top row, beside the close button; its text names the menu. Default "Menu". */
  readonly title?: React.ReactNode
  /** The close button's accessible name. Default "Close menu". */
  readonly closeLabel?: string
  /** The `MobileNavItem`s, in a `<nav>` that scrolls when they don't fit. */
  readonly children?: React.ReactNode
}

/** The full-screen menu. */
export const MobileNavContent = React.forwardRef<HTMLDivElement, MobileNavContentProps>(
  (
    { title = 'Menu', closeLabel = 'Close menu', onCloseAutoFocus, className, children, ...props },
    ref,
  ) => {
    const { triggerRef } = React.useContext(MobileNavContext)
    // Radix's own focus return scrolls to the trigger, undoing the jump of an in-page link.
    const returnFocus = (event: Event): void => {
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented) return
      event.preventDefault()
      triggerRef.current?.focus({ preventScroll: true })
    }
    return (
      <SheetPortal>
        {/* Fully covered by the menu, but it holds Radix's scroll lock. */}
        <SheetOverlay className="md:hidden" />
        <DialogPrimitive.Content
          ref={ref}
          // No description: older Radix versions in our range warn unless this is explicit.
          aria-describedby={undefined}
          onCloseAutoFocus={returnFocus}
          className={cn(
            'fixed inset-0 z-50 flex flex-col bg-background text-foreground md:hidden',
            // 0 unless the page's viewport meta sets `viewport-fit=cover`.
            'pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]',
            'motion-safe:data-[state=open]:animate-in data-[state=open]:fade-in-0',
            'motion-safe:data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
            '[animation-duration:150ms]',
            className,
          )}
          {...props}
        >
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
            <SheetTitle className="min-w-0 truncate leading-normal">{title}</SheetTitle>
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={closeLabel}
                className="size-11 shrink-0"
              >
                <X className="size-5" aria-hidden="true" />
              </Button>
            </SheetClose>
          </div>
          <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
            {children}
          </nav>
        </DialogPrimitive.Content>
      </SheetPortal>
    )
  },
)
MobileNavContent.displayName = 'MobileNavContent'

export interface MobileNavItemProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  /** The current page: `aria-current="page"` and the accent tint. */
  readonly isActive?: boolean
  /** Render the single child (a framework Link) as the item instead of an `<a>`. */
  readonly asChild?: boolean
}

/** One link. Choosing it closes the menu, whether or not its handler prevents the default. */
export const MobileNavItem = React.forwardRef<HTMLAnchorElement, MobileNavItemProps>(
  ({ isActive = false, asChild = false, className, onClick, ...props }, ref) => {
    const { setOpen } = React.useContext(MobileNavContext)
    const Comp = asChild ? Slot : 'a'
    return (
      <Comp
        ref={ref}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex min-h-12 items-center gap-3 rounded-lg px-4 py-2 text-lg motion-safe:transition-colors',
          // The scroll margin keeps a ring whole when focus scrolls the item to the list's edge.
          `scroll-my-1 ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
          isActive
            ? 'bg-accent-subtle font-semibold text-accent-subtle-foreground'
            : 'font-medium text-foreground hover:bg-muted',
          className,
        )}
        onClick={(event) => {
          onClick?.(event)
          setOpen(false)
        }}
        {...props}
      />
    )
  },
)
MobileNavItem.displayName = 'MobileNavItem'
