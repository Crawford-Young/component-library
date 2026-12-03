import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('useIsomorphicLayoutEffect', () => {
  it('is useLayoutEffect in the browser', async () => {
    const { useIsomorphicLayoutEffect } = await import('./use-isomorphic-layout-effect')
    expect(useIsomorphicLayoutEffect).toBe(React.useLayoutEffect)
  })

  it('is useEffect on the server, where React 18 warns about useLayoutEffect', async () => {
    vi.stubGlobal('window', undefined)
    vi.resetModules()
    const { useIsomorphicLayoutEffect } = await import('./use-isomorphic-layout-effect')
    expect(useIsomorphicLayoutEffect).toBe(React.useEffect)
  })
})
