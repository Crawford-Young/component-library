import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import postcss, { type AtRule, type Rule } from 'postcss'
import tailwindcss from 'tailwindcss'
import { describe, expect, it } from 'vitest'

const BASE_CSS_PATH = join(__dirname, '../../src/styles/base.css')
const css = readFileSync(BASE_CSS_PATH, 'utf-8')

/** Resolves CSS hex escapes (`\61 ` → `a`) the way a browser reads an identifier. */
function unescapeIdent(ident: string): string {
  return ident.replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex: string) =>
    String.fromCodePoint(Number.parseInt(hex, 16)),
  )
}

function enclosingLayer(rule: Rule): string | undefined {
  let parent = rule.parent
  while (parent && parent.type !== 'root') {
    if (parent.type === 'atrule' && (parent as AtRule).name === 'layer') {
      return unescapeIdent((parent as AtRule).params)
    }
    parent = parent.parent
  }
  return undefined
}

describe('base.css — cascade layer', () => {
  const rules: Rule[] = []
  postcss.parse(css).walkRules((rule) => {
    rules.push(rule)
  })

  // Inside `base`, Tailwind v4's preflight `*, ::before, ::after { border: 0 solid }` has zero
  // specificity. `html *` (0,0,1) beats it whichever file a consumer imports first, while the
  // layer keeps it below `utilities`.
  it('scopes the universal reset under `html` so it outranks preflight in either import order', () => {
    expect(rules.map((r) => r.selector.replace(/\s+/g, ' '))).toEqual([
      'html *, html *::before, html *::after',
      'body',
    ])
  })

  // Unlayered CSS beats every cascade layer, so an unlayered `* { border-color }` overrides a
  // Tailwind v4 consumer's `@layer utilities` border colours (#186).
  it.each(rules.map((rule) => [rule.selector.replace(/\s+/g, ' '), rule] as const))(
    '%s sits in the `base` cascade layer',
    (_, rule) => {
      expect(enclosingLayer(rule)).toBe('base')
    },
  )

  // Tailwind 3's postcss plugin throws on a literal `@layer base` in any file without
  // `@tailwind base` — which is every v3 consumer that imports styles.css from JS.
  it('passes through Tailwind 3 postcss without a missing-@tailwind-base error', async () => {
    const result = await postcss([tailwindcss({ content: [{ raw: '' }] })]).process(css, {
      from: BASE_CSS_PATH,
    })
    expect(result.css).toContain('border-color: rgb(var(--border))')
  })
})
