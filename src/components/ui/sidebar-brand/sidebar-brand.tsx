'use client'
import * as React from 'react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { PENDING_LABEL, SidebarContext } from '@/components/ui/sidebar/sidebar-context'

export interface SidebarBrandProps {
  readonly logo: React.ReactNode
  readonly title: React.ReactNode
  readonly href?: string
  readonly className?: string
  /** view-transition-name for the splash → app morph. Pass ONLY once the
      splash is gone (same state update) — two mounted elements sharing a
      name make the browser skip the transition. See startBrandHandoff. */
  readonly handoffName?: string
}

export function SidebarBrand({
  logo,
  title,
  href,
  className,
  handoffName,
}: SidebarBrandProps): React.JSX.Element {
  const { collapsed, pending } = React.useContext(SidebarContext)
  const Tag = href !== undefined ? 'a' : 'div'

  return (
    <Tag
      {...(href !== undefined ? { href } : {})}
      className={cn(
        'border-border flex h-14 shrink-0 items-center border-b',
        // Full-bleed in the sidebar, which clips its overflow: the ring and outline go inside.
        href !== undefined &&
          `hover:bg-muted transition-colors motion-reduce:transition-none ${FOCUS_OUTLINE} focus-visible:-outline-offset-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`,
        className,
      )}
    >
      {/* Fixed-width slot matches collapsed sidebar width — logo never moves */}
      <span className="flex w-14 shrink-0 items-center justify-center">{logo}</span>
      <span
        style={handoffName !== undefined ? { viewTransitionName: handoffName } : undefined}
        className={cn(
          'text-foreground truncate text-sm font-bold transition-all motion-reduce:transition-none duration-base ease-out',
          collapsed ? 'w-0 overflow-hidden opacity-0' : 'flex-1 pr-4',
          pending && PENDING_LABEL,
        )}
      >
        {title}
      </span>
    </Tag>
  )
}
