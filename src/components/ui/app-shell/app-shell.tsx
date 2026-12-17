import * as React from 'react'
import { cn } from '@/lib/utils'

interface AppShellProps {
  readonly sidebar: React.ReactNode
  readonly topbar: React.ReactNode
  readonly children: React.ReactNode
  readonly className?: string
  /**
   * Phone navigation (#245), e.g. a `BottomNav`. When set, below `md` the sidebar is hidden, the
   * main is padded by the bar's height (64px plus the bottom safe-area inset) so the bar never
   * covers its last content, and the shell takes the dynamic viewport height. At `md` and up the
   * layout is the same as without it. `null` / `false` count as absent.
   */
  readonly bottomNav?: React.ReactNode
}

export function AppShell({
  sidebar,
  topbar,
  children,
  className,
  bottomNav,
}: AppShellProps): React.JSX.Element {
  // `null` / `false` (a conditional `bottomNav`) keep the rail, like an absent prop.
  const hasBottomNav = bottomNav !== undefined && bottomNav !== null && bottomNav !== false
  return (
    <div
      className={cn(
        'flex h-screen overflow-hidden bg-background',
        // 100vh is the large viewport on phones, taller than what shows under the browser bars.
        hasBottomNav && 'h-dvh md:h-screen',
        className,
      )}
    >
      {/* `contents` keeps the sidebar a flex item of the shell at md and up, as without the bar. */}
      {hasBottomNav ? <div className="hidden md:contents">{sidebar}</div> : sidebar}
      <div className="flex flex-1 flex-col overflow-hidden">
        {topbar}
        <main
          className={cn(
            'flex-1 overflow-y-auto',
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
