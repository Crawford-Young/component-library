// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'
import { enclosingLayer } from './compile-tailwind'

describe('toast.css', () => {
  const root = postcss.parse(readFileSync(join(__dirname, '../../src/styles/toast.css'), 'utf-8'))

  // Sonner injects its rules unlayered, so a layered rule here would lose to all of them.
  it('stays out of the cascade layers and only touches the library Toaster', () => {
    root.walkRules((rule) => {
      expect(enclosingLayer(rule)).toBeFalsy()
      expect(rule.selector.startsWith('.cy-toaster')).toBe(true)
    })
  })

  // `!important` here would beat a consumer's inline styles.
  it('has no !important', () => {
    root.walkDecls((decl) => {
      expect(decl.important ?? false).toBe(false)
    })
  })
})
