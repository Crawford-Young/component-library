import * as React from 'react'

/**
 * Whether a CSS media query matches, live. `false` on the server and for the hydrating render, so
 * markup never mismatches; the real value follows straight after. For anything CSS can do, use a
 * CSS media query instead.
 */
export function useMatchMedia(query: string): boolean {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      // jsdom (a common consumer test env) has no matchMedia
      if (typeof window.matchMedia !== 'function') return () => undefined
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query],
  )
  return React.useSyncExternalStore(
    subscribe,
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
    () => false,
  )
}
