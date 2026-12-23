import * as React from 'react'

export interface SidebarContextValue {
  readonly collapsed: boolean
  /** True until the sidebar has read the viewport; CSS collapses phones meanwhile. */
  readonly pending?: boolean
}

export const SidebarContext = React.createContext<SidebarContextValue>({ collapsed: false })

/** Hides a label on phones while `pending`, matching the collapsed look. */
export const PENDING_LABEL =
  '[@media(max-width:767px)]:w-0 [@media(max-width:767px)]:flex-none [@media(max-width:767px)]:overflow-hidden [@media(max-width:767px)]:pr-0 [@media(max-width:767px)]:opacity-0'
