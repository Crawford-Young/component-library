import * as React from 'react'

export interface OverflowTabStop {
  readonly ref: (el: HTMLElement | null) => void
  readonly tabIndex: 0 | -1
}

/**
 * Makes a scroll container a tab stop, but only while its content overflows: a keyboard can then
 * scroll it even when nothing inside takes focus. Otherwise it stays `-1`, focusable by script
 * (Radix focuses the box of a popover with no control in it).
 */
export function useOverflowTabStop(): OverflowTabStop {
  const elRef = React.useRef<HTMLElement | null>(null)
  const observerRef = React.useRef<ResizeObserver | null>(null)
  const [overflows, setOverflows] = React.useState(false)

  const measure = React.useCallback(() => {
    const el = elRef.current
    setOverflows(el !== null && el.scrollHeight > el.clientHeight)
  }, [])

  const ref = React.useCallback(
    (el: HTMLElement | null) => {
      observerRef.current?.disconnect()
      observerRef.current = null
      elRef.current = el
      if (el !== null && typeof ResizeObserver === 'function') {
        observerRef.current = new ResizeObserver(measure)
        observerRef.current.observe(el)
      }
    },
    [measure],
  )

  // Content swapped inside a box already at its height cap resizes nothing, so every render
  // measures again.
  React.useEffect(measure)

  return { ref, tabIndex: overflows ? 0 : -1 }
}
