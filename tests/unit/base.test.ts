// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import postcss, { type Rule } from 'postcss'
import { describe, expect, it } from 'vitest'
import {
  compileTailwind,
  declValues,
  enclosingLayer,
  layerOrder,
  rulesFor,
} from './compile-tailwind'

const BASE_CSS_PATH = join(__dirname, '../../src/styles/base.css')
const css = readFileSync(BASE_CSS_PATH, 'utf-8')
const RESET = 'html *, html *::before, html *::after'

describe('base.css — cascade layer', () => {
  const rules: Rule[] = []
  postcss.parse(css).walkRules((rule) => {
    rules.push(rule)
  })

  // Inside `base`, Tailwind 4's preflight `*, ::before, ::after { border: 0 solid }` has zero
  // specificity. `html *` (0,0,1) beats it whichever file a consumer imports first, while the
  // layer keeps it below `utilities`.
  it('scopes the universal reset under `html` so it outranks preflight in either import order', () => {
    expect(rules.map((r) => r.selector.replace(/\s+/g, ' '))).toEqual([
      RESET,
      'body',
      expect.stringMatching(/^:where\(\[data-scroll-layer\]\) :where\(/),
    ])
  })

  // Unlayered CSS beats every cascade layer, so an unlayered `* { border-color }` overrides a
  // Tailwind 4 consumer's `@layer utilities` border colours (#186).
  it.each(rules.map((rule) => [rule.selector.replace(/\s+/g, ' '), rule] as const))(
    '%s sits in the `base` cascade layer',
    (_, rule) => {
      expect(enclosingLayer(rule)).toBe('base')
    },
  )
})

describe('base.css — in a Tailwind 4 consumer', () => {
  it.each([
    ['after', `@import 'tailwindcss' source(none);\n@import '${BASE_CSS_PATH}';`],
    ['before', `@import '${BASE_CSS_PATH}';\n@import 'tailwindcss' source(none);`],
  ])('imported %s tailwindcss, joins `base` below a `border-*` utility', async (_, imports) => {
    const root = await compileTailwind(`${imports}\n@source inline('border-red-500');`)

    const [reset] = rulesFor(root, RESET)
    expect(reset && enclosingLayer(reset)).toBe('base')
    expect(declValues(root, RESET, 'border-color')).toEqual(['rgb(var(--border))'])

    const [utility] = rulesFor(root, '.border-red-500')
    expect(utility && enclosingLayer(utility)).toBe('utilities')

    const layers = layerOrder(root)
    expect(layers.indexOf('base')).toBeGreaterThanOrEqual(0)
    expect(layers.indexOf('base')).toBeLessThan(layers.indexOf('utilities'))
  })
})
