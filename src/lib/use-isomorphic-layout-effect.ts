import * as React from 'react'

/** `useLayoutEffect` in the browser, `useEffect` on the server (React 18 warns there). */
export const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect
