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
import { useMatchMedia } from '@/lib/use-match-media'
import { cn } from '@/lib/utils'

/*
 * A site header's phone menu: a full-screen dialog of links behind a menu button. The Sheet parts
 * bring the focus trap, scroll lock and Escape. Below `md` only: the trigger and the menu are
 * `md:hidden`, and at `md` the menu is not rendered at all, since a modal nobody can see would
 * leave the page locked. Unmounting it, rather than closing it, matters for a menu that is already
 * closing: `md:hidden` stops its exit animation, and Radix would wait forever for the end.
 */

/** Tailwind's `md`, matching the `md:hidden` classes below. */
const DESKTOP_QUERY = '(min-width: 48rem)'

/** The link that closed the menu. */
interface Choice {
  readonly click: MouseEvent
  /** What an in-page `#hash` link points at. */
  readonly target: HTMLElement | null
}

interface MobileNavContextValue {
  readonly setOpen: (open: boolean, choice?: Choice) => void
  readonly isDesktop: boolean
  readonly triggerRef: React.RefObject<HTMLButtonElement | null>
  /** Null when the menu closed any other way: Escape, the close button, Back. */
  readonly choiceRef: React.RefObject<Choice | null>
}

const MobileNavContext = React.createContext<MobileNavContextValue>({
  setOpen: () => undefined,
  isDesktop: false,
  triggerRef: React.createRef(),
  choiceRef: React.createRef(),
})

const isLink = (element: HTMLElement): element is HTMLAnchorElement => element.matches('a')

/** A click that opens or saves a link elsewhere and leaves this page as it is. */
const isModified = (event: React.MouseEvent): boolean =>
  event.ctrlKey || event.metaKey || event.shiftKey || event.altKey

function hashTarget(element: HTMLElement): HTMLElement | null {
  if (!isLink(element)) return null
  const [page] = element.href.split('#')
  const [currentPage] = window.location.href.split('#')
  // As written: `element.hash` is percent-encoded, an id is not.
  const id = element.getAttribute('href')?.split('#')[1]
  return id && page === currentPage ? document.getElementById(id) : null
}

const toChoice = (event: React.MouseEvent<HTMLElement>): Choice => ({
  click: event.nativeEvent,
  target: hashTarget(event.currentTarget),
})

/** Makes `target` the place Tab goes on from, as the browser does when it follows a `#hash`. */
function startTabAt(target: HTMLElement): void {
  target.focus({ preventScroll: true })
  if (target.matches(':focus')) return
  // Not focusable. The browser remembers the last focused element after it loses focus.
  target.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: true })
  target.blur()
  target.removeAttribute('tabindex')
}

export interface MobileNavProps {
  /** Controlled open state; pair it with `onOpenChange`. */
  readonly open?: boolean
  readonly defaultOpen?: boolean
  /**
   * Also fires when the menu closes itself: a chosen link, Back / Forward, or reaching `md`. The
   * menu is not shown at `md` and up, even if `open` stays true.
   */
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
  const isDesktop = useMatchMedia(DESKTOP_QUERY)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const choiceRef = React.useRef<Choice | null>(null)
  // An inline onOpenChange is new each render: read from a ref, it re-runs no effect below.
  const onOpenChangeRef = React.useRef(onOpenChange)
  React.useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  }, [onOpenChange])
  const setOpen = React.useCallback((next: boolean, choice?: Choice): void => {
    choiceRef.current = choice ?? null
    setUncontrolledOpen(next)
    onOpenChangeRef.current?.(next)
  }, [])
  const context = React.useMemo(
    () => ({ setOpen, isDesktop, triggerRef, choiceRef }),
    [setOpen, isDesktop],
  )

  React.useEffect(() => {
    if (!open) return
    const close = (): void => setOpen(false)
    if (isDesktop) {
      close()
      return
    }
    // Back and Forward (Android's back gesture too) change the page without a click in the menu.
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [open, isDesktop, setOpen])

  return (
    <MobileNavContext.Provider value={context}>
      <Sheet open={open} onOpenChange={(next) => setOpen(next)}>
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

/** The 44px menu button. Focus returns to it when the menu closes without a chosen link. */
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
  'title' | 'asChild' | 'forceMount' | 'aria-label'
> {
  /**
   * Top row, beside the close button; its text names the menu. Default "Menu". A link in it needs
   * a `MobileNavClose` around it to close the menu.
   */
  readonly title?: React.ReactNode
  /** Controls beside the close button, e.g. a theme toggle: outside the title and the `<nav>`. */
  readonly actions?: React.ReactNode
  /** The close button's accessible name. Default "Close menu". */
  readonly closeLabel?: string
  /** The `<nav>`'s accessible name. Default "Main navigation", as in `BottomNav`. */
  readonly navLabel?: string
  /** Not accepted: `title` names the menu and `navLabel` its `<nav>`. */
  readonly 'aria-label'?: never
  /** The `MobileNavItem`s, in a `<nav>` that scrolls when they don't fit. */
  readonly children?: React.ReactNode
}

/** The full-screen menu. */
export const MobileNavContent = React.forwardRef<HTMLDivElement, MobileNavContentProps>(
  (
    {
      title = 'Menu',
      actions,
      closeLabel = 'Close menu',
      navLabel = 'Main navigation',
      onOpenAutoFocus,
      onCloseAutoFocus,
      onBlur,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const { isDesktop, triggerRef, choiceRef } = React.useContext(MobileNavContext)
    const closeRef = React.useRef<HTMLButtonElement>(null)
    // Radix would start on the first button, which may be one of the actions.
    const startOnClose = (event: Event): void => {
      onOpenAutoFocus?.(event)
      if (event.defaultPrevented) return
      event.preventDefault()
      closeRef.current?.focus()
    }
    // The menu takes focus back until it is closed: from a `useLayoutEffect` or `autoFocus` of the
    // render that closes it, too. Kept, so a chosen link can give it to where the app put it.
    const refusedFocusRef = React.useRef<React.FocusEvent | null>(null)
    const handOverFocus = (event: Event): void => {
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented) return
      // Radix's own focus return scrolls the page to the trigger.
      event.preventDefault()
      // Already moved, by the app (a new page's heading) or by the reader.
      if (document.activeElement !== document.body) return
      const choice = choiceRef.current
      if (choice === null) {
        triggerRef.current?.focus({ preventScroll: true })
        return
      }
      const refused = refusedFocusRef.current
      if (refused && refused.timeStamp >= choice.click.timeStamp) {
        ;(refused.relatedTarget as HTMLElement).focus({ preventScroll: true })
      } else if (choice.click.defaultPrevented) {
        // Not prevented, the browser follows the link and moves its Tab start there itself.
        startTabAt(choice.target ?? document.body)
      }
    }
    if (isDesktop) return null
    return (
      <SheetPortal>
        {/* Fully covered by the menu, but it holds Radix's scroll lock. */}
        <SheetOverlay className="md:hidden" />
        <DialogPrimitive.Content
          ref={ref}
          // No description: older Radix versions in our range warn unless this is explicit.
          aria-describedby={undefined}
          onOpenAutoFocus={startOnClose}
          onCloseAutoFocus={handOverFocus}
          onBlur={(event) => {
            onBlur?.(event)
            const { currentTarget, relatedTarget } = event
            if (relatedTarget && !currentTarget.contains(relatedTarget)) {
              refusedFocusRef.current = event
            }
          }}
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
            {/* The padding keeps `truncate` from cutting the focus ring of a link in the title. */}
            <SheetTitle className="-mx-2 -my-1 min-w-0 truncate px-2 py-1 leading-normal">
              {title}
            </SheetTitle>
            <div className="flex shrink-0 items-center gap-1">
              {actions}
              <SheetClose asChild>
                <Button
                  ref={closeRef}
                  variant="ghost"
                  size="icon"
                  aria-label={closeLabel}
                  className="size-11 shrink-0"
                >
                  <X className="size-5" aria-hidden="true" />
                </Button>
              </SheetClose>
            </div>
          </div>
          <nav
            aria-label={navLabel}
            className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
          >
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

/**
 * One link. Choosing it closes the menu, whether or not its handler prevents the default. A click
 * that opens it elsewhere (Ctrl, Cmd, Shift, middle button) does not.
 */
export const MobileNavItem = React.forwardRef<HTMLElement, MobileNavItemProps>(
  ({ isActive = false, asChild = false, className, onClick, ...props }, ref) => {
    const { setOpen } = React.useContext(MobileNavContext)
    const Comp = asChild ? Slot : 'a'
    return (
      <Comp
        ref={ref as React.Ref<HTMLAnchorElement>}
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
          if (!isModified(event)) setOpen(false, toChoice(event))
        }}
        {...props}
      />
    )
  },
)
MobileNavItem.displayName = 'MobileNavItem'

export interface MobileNavCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Render the single child, e.g. the brand's framework Link, instead of a `<button>`. */
  readonly asChild?: boolean
}

/**
 * Closes the menu from outside the list: the brand link in `title`, or a control in `actions`.
 * At least 44px and otherwise unstyled. It closes even when a handler prevents the default, as
 * framework Links do. A link in it closes the menu like a `MobileNavItem`; anything else closes
 * it like the close button, with focus back on the trigger.
 */
export const MobileNavClose = React.forwardRef<HTMLElement, MobileNavCloseProps>(
  ({ asChild = false, className, onClick, ...props }, ref) => {
    const { setOpen } = React.useContext(MobileNavContext)
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp
        ref={ref as React.Ref<HTMLButtonElement>}
        type={asChild ? undefined : 'button'}
        className={cn(
          '-mx-1 inline-flex min-h-11 min-w-11 max-w-[calc(100%+0.5rem)] items-center gap-2 rounded-lg px-1',
          `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
          className,
        )}
        onClick={(event) => {
          onClick?.(event)
          if (!isLink(event.currentTarget)) setOpen(false)
          else if (!isModified(event)) setOpen(false, toChoice(event))
        }}
        {...props}
      />
    )
  },
)
MobileNavClose.displayName = 'MobileNavClose'
