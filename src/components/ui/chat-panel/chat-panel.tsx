import * as React from 'react'
import { X } from 'lucide-react'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

const TABBABLE =
  'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]'

function tabbable(panel: HTMLElement): HTMLElement[] {
  return [...panel.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(':disabled, [type="hidden"]') &&
      element.closest('[inert], [hidden]') === null &&
      isRendered(element),
  )
}

/** False under `display: none` or `visibility: hidden`; a browser without the check counts all. */
function isRendered(element: HTMLElement): boolean {
  if (typeof element.checkVisibility !== 'function') return true
  // `checkVisibilityCSS` is the older name of `visibilityProperty`.
  return element.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true })
}

/** Wraps Tab inside `panel`; focus in a portal outside it is left to the portal. */
function trapTab(event: KeyboardEvent, panel: HTMLElement): void {
  const active = document.activeElement
  if (active !== document.body && !panel.contains(active)) return
  const items = tabbable(panel)
  const first = items[0]!
  const last = items[items.length - 1]!
  let target: HTMLElement | undefined
  if (active === document.body || active === panel) target = event.shiftKey ? last : first
  else if (active === first && event.shiftKey) target = last
  else if (active === last && !event.shiftKey) target = first
  if (!target) return
  event.preventDefault()
  target.focus()
}

export interface ChatPanelProps extends React.ComponentPropsWithoutRef<'aside'> {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  /** Accessible name for the panel and the default header text when `header` is omitted. */
  readonly title: string
  /** Replaces the default title text in the header row. */
  readonly header?: React.ReactNode
  /** Rendered between the header and the close button. */
  readonly actions?: React.ReactNode
  /**
   * When false, no backdrop is rendered, the page stays interactive and Tab may leave the panel.
   * When true (default), focus stays in the open panel.
   */
  readonly modal?: boolean
}

/**
 * Opening moves focus into the panel (a non-modal panel mounted already open leaves it where it
 * is); closing returns it to whatever had it before, unless the user has since moved elsewhere.
 */
export function ChatPanel({
  open,
  onOpenChange,
  title,
  header,
  actions,
  modal = true,
  children,
  className,
  ...props
}: ChatPanelProps): React.JSX.Element {
  const panelRef = React.useRef<HTMLDivElement>(null)
  // An `aside` may not take a dialog role (axe aria-allowed-role), so those render a `div`.
  // Keep `role` fixed while mounted: switching the element remounts `children`.
  const Panel = (props.role === 'dialog' || props.role === 'alertdialog' ? 'div' : 'aside') as 'div'

  const modalRef = React.useRef(modal)
  const mountedOpen = React.useRef(open)
  // Mounted already open, a child's `autoFocus` moves focus before our effect can read it.
  const focusAtMount = React.useRef(
    open && typeof document !== 'undefined' ? document.activeElement : null,
  )
  React.useEffect(() => {
    modalRef.current = modal
  }, [modal])

  React.useEffect(() => {
    panelRef.current!.inert = !open
  }, [open, Panel])

  React.useEffect(() => {
    if (!open) {
      mountedOpen.current = false
      return
    }
    const panel = panelRef.current!
    const active = document.activeElement
    const opener = panel.contains(active) ? focusAtMount.current : active
    focusAtMount.current = null
    if (!panel.contains(active) && (modalRef.current || !mountedOpen.current)) {
      panel.focus({ preventScroll: true })
    }
    return () => {
      const now = document.activeElement
      // Closing drops focus to the body when the focused child unmounts.
      if (now === document.body || panel.contains(now)) {
        ;(opener as HTMLElement | null)?.focus({ preventScroll: true })
      }
    }
  }, [open, Panel])

  React.useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.key === 'Escape') {
        onOpenChange(false)
      } else if (event.key === 'Tab' && modalRef.current) {
        trapTab(event, panelRef.current!)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, onOpenChange])

  return (
    <>
      {modal && open && (
        <div
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-xs"
          aria-hidden="true"
          onClick={() => onOpenChange(false)}
        />
      )}
      <Panel
        ref={panelRef}
        aria-label={title}
        aria-hidden={!open}
        tabIndex={-1}
        {...props}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-[380px] max-w-full flex-col border-l border-border bg-surface shadow-xl [--panel-surface:var(--surface)]',
          'outline-hidden',
          'transition-transform duration-300 ease-in-out motion-reduce:transition-none',
          open ? 'translate-x-0' : 'translate-x-full',
          className,
        )}
      >
        <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-4">
          {header ?? <span className="text-sm font-semibold text-foreground">{title}</span>}
          <div className="ml-auto flex items-center gap-1">
            {actions}
            <button
              type="button"
              aria-label="Close panel"
              onClick={() => onOpenChange(false)}
              className={`inline-flex h-9 w-9 ${COARSE_TARGET} items-center justify-center rounded text-muted-foreground transition-colors hover:bg-item-hover hover:text-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        {open && <div className="flex-1 overflow-y-auto">{children}</div>}
      </Panel>
    </>
  )
}
