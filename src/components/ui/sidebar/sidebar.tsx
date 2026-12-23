'use client'
import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { SidebarContext } from './sidebar-context'

/** Below Tailwind's `md` breakpoint (768px). */
const MOBILE_MEDIA_QUERY = '(max-width: 767px)'

/** `w-14` on phones and `w-64` above, until the preference is read. Only the variable changes by
    viewport: a `w-14` behind a media query would outrank a width set in `className`. */
const PENDING_WIDTH =
  'w-(--cy-sidebar-w) [--cy-sidebar-w:16rem] [@media(max-width:767px)]:[--cy-sidebar-w:3.5rem]'

/** Phone width collapses by default; a stored 'true' collapses on a wide screen. Both only ever
    collapse, so a stored 'false' never expands over the phone default. */
function getPreferCollapsed(): boolean {
  // jsdom (a common consumer test env) has no matchMedia at all.
  if (typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_MEDIA_QUERY).matches) {
    return true
  }
  // localStorage can throw in privacy modes.
  try {
    return localStorage.getItem('sidebar-collapsed') === 'true'
  } catch {
    return false
  }
}

/** `true` on the client after hydration, `false` on the server and during hydration. */
function subscribeNever(): () => void {
  return () => {}
}
function getClientSnapshot(): boolean {
  return true
}
function getServerSnapshot(): boolean {
  return false
}

export interface SidebarProps {
  readonly header?: React.ReactNode
  readonly collapsedHeader?: React.ReactNode
  readonly children: React.ReactNode
  readonly footer?: React.ReactNode
  /** Controlled collapsed state. When provided, internal state and localStorage persistence are disabled. */
  readonly collapsed?: boolean
  /** Fires with the next collapsed value on every toggle, in both modes. */
  readonly onCollapsedChange?: (collapsed: boolean) => void
  readonly className?: string
}

export function Sidebar({
  header,
  collapsedHeader,
  children,
  footer,
  collapsed: collapsedProp,
  onCollapsedChange,
  className,
}: SidebarProps): React.JSX.Element {
  // Hydration renders expanded to match the server. The first client render after it reads the
  // preference (phone width, or a stored wide-screen collapse) once and latches it, so a later
  // viewport change never flips the sidebar on an unrelated re-render; a toggle replaces it.
  const isClient = React.useSyncExternalStore(subscribeNever, getClientSnapshot, getServerSnapshot)
  const [latched, setLatched] = React.useState<boolean | null>(null)
  if (isClient && latched === null) setLatched(getPreferCollapsed())
  // Only a press animates the width: applying the preference must not slide the page after paint.
  const [toggled, setToggled] = React.useState(false)
  const controlled = collapsedProp !== undefined
  const collapsed = controlled ? collapsedProp : (latched ?? false)
  // The server can't read the viewport, so until the preference is read CSS collapses phones.
  const pending = !controlled && latched === null

  function handleToggle(): void {
    const next = !collapsed
    if (!controlled) {
      setLatched(next)
      setToggled(true)
      try {
        localStorage.setItem('sidebar-collapsed', String(next))
      } catch {
        // Privacy modes and full quotas throw; the toggle itself still applies.
      }
    }
    onCollapsedChange?.(next)
  }

  return (
    <SidebarContext.Provider value={{ collapsed, pending }}>
      <aside
        aria-label="Main sidebar"
        className={cn(
          'flex h-full flex-col overflow-hidden border-r border-border bg-surface',
          (controlled || toggled) && 'transition-all motion-reduce:transition-none duration-200',
          pending ? PENDING_WIDTH : collapsed ? 'w-14' : 'w-64',
          className,
        )}
      >
        {(header !== undefined || collapsedHeader !== undefined) && (
          <div className="shrink-0">
            {collapsed && collapsedHeader !== undefined ? collapsedHeader : header}
          </div>
        )}
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Main navigation">
          {children}
        </nav>
        <div className="shrink-0 border-t border-border p-2">
          <button
            type="button"
            onClick={handleToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex w-full items-center justify-center rounded-md p-2 text-muted-foreground transition-colors motion-reduce:transition-none hover:bg-muted hover:text-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {footer !== undefined && (
          <div className="shrink-0 overflow-hidden border-t border-border p-2">{footer}</div>
        )}
      </aside>
    </SidebarContext.Provider>
  )
}
