'use client'
import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SidebarContext } from './sidebar-context'

/** Below Tailwind's `md` breakpoint (768px). */
const MOBILE_MEDIA_QUERY = '(max-width: 767px)'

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
  // Start expanded so the first client render matches the server; the stored preference is read
  // after mount (an effect), never during render, or a stored 'true' mismatches on hydration.
  const [internalCollapsed, setInternalCollapsed] = React.useState(false)
  React.useEffect(() => {
    // localStorage can throw in privacy modes.
    try {
      if (localStorage.getItem('sidebar-collapsed') === 'true') setInternalCollapsed(true)
    } catch {
      // keep the expanded default
    }
  }, [])
  // Phone-width default: start collapsed below the md breakpoint. Read in an effect, not during
  // render, so SSR and the hydration pass stay identical; the stored preference is a wide-screen
  // one and is never overwritten here. Both effects only ever collapse, so their order does not
  // matter: a stored 'false' never expands over the phone default.
  // jsdom (a common consumer test env) has no matchMedia at all.
  React.useEffect(() => {
    if (typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_MEDIA_QUERY).matches) {
      setInternalCollapsed(true)
    }
  }, [])
  const controlled = collapsedProp !== undefined
  const collapsed = controlled ? collapsedProp : internalCollapsed

  function handleToggle(): void {
    const next = !collapsed
    if (!controlled) {
      setInternalCollapsed(next)
      try {
        localStorage.setItem('sidebar-collapsed', String(next))
      } catch {
        // Privacy modes and full quotas throw; the toggle itself still applies.
      }
    }
    onCollapsedChange?.(next)
  }

  return (
    <SidebarContext.Provider value={{ collapsed }}>
      <aside
        aria-label="Main sidebar"
        className={cn(
          'flex h-full flex-col overflow-hidden border-r border-border bg-surface transition-all duration-200',
          collapsed ? 'w-14' : 'w-64',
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
            className="flex w-full items-center justify-center rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
