import type * as React from 'react'

/** Whether a slot was given something to draw: `undefined`, `null` and `false` render nothing. */
export function hasSlot(node: React.ReactNode): boolean {
  return node !== undefined && node !== null && node !== false
}
