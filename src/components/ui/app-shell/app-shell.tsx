import * as React from 'react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

export interface AppShellProps {
  readonly sidebar: React.ReactNode
  readonly topbar: React.ReactNode
  readonly children: React.ReactNode
  readonly className?: string
  /**
   * Phone navigation (#245), e.g. a `BottomNav`. When set, below `md` the sidebar is hidden, the
   * main is padded by the bar's height (64px plus the bottom safe-area inset) so the bar never
   * covers its last content, and the shell takes the dynamic viewport height. At `md` and up the
   * layout is the same as without it. Falsy values (`null`, `false`, `''`, `0`) count as absent.
   */
  readonly bottomNav?: React.ReactNode
}

/**
 * Layout shell: sidebar, topbar and a scrolling `<main>`.
 *
 * The `<main>` is a tab stop (`tabIndex={0}`, #568): it scrolls (`overflow-y-auto`), and a scroll
 * container that holds no focusable element cannot be scrolled from the keyboard (axe
 * `scrollable-region-focusable`). Focus order: sidebar, topbar, then the main, then the main's own
 * focusable content, then `bottomNav`. The main shows an inset focus ring. The stop is always
 * present, even when the content fits or has its own links, so the order never changes with content.
 */
export function AppShell({
  sidebar,
  topbar,
  children,
  className,
  bottomNav,
}: AppShellProps): React.JSX.Element {
  // Falsy values (`null`, `false`, `''`, `0`: a conditional `bottomNav`) keep the rail, like an absent prop.
  const hasBottomNav = Boolean(bottomNav)
  return (
    <div
      className={cn(
        'flex h-screen overflow-hidden bg-background',
        // 100vh is the large viewport on phones, taller than what shows under the browser bars.
        hasBottomNav && 'max-md:h-dvh',
        className,
      )}
    >
      {/* `contents` keeps the sidebar a flex item of the shell at md and up, as without the bar. */}
      {hasBottomNav ? <div className="hidden md:contents">{sidebar}</div> : sidebar}
      <div className="flex flex-1 flex-col overflow-hidden">
        {topbar}
        <main
          // a scroll container must be focusable to scroll from the keyboard (axe scrollable-region-focusable)
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className={cn(
            `flex-1 overflow-y-auto ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`,
            hasBottomNav && 'pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0',
          )}
        >
          {children}
        </main>
      </div>
      {bottomNav}
    </div>
  )
}
