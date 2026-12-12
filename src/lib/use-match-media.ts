import * as React from 'react'

/** SSR-safe media-query subscription — false on the server, live on the client. */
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
