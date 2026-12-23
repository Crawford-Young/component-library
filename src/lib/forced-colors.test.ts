// @vitest-environment node
import type { AtRule, Rule } from 'postcss'
import { describe, expect, it } from 'vitest'
import { compileTailwind } from '../../tests/unit/compile-tailwind'
import * as forced from './forced-colors'

/** Whether `rule` sits in the forced-colours media query. */
function inForcedColors(rule: Rule): boolean {
  for (let p = rule.parent; p && p.type !== 'root'; p = p.parent) {
    const at = p as AtRule
    if (at.type === 'atrule' && at.name === 'media' && at.params === '(forced-colors: active)') {
      return true
    }
  }
  return false
}

/** The utility rules a Tailwind 4 consumer gets for `classes`. */
async function rulesOf(classes: string): Promise<Rule[]> {
  const root = await compileTailwind(
    `@import 'tailwindcss/utilities.css' source(none);
     @source inline(${JSON.stringify(classes)});`,
  )
  const rules: Rule[] = []
  root.walkRules((rule) => {
    if (rule.selector.startsWith('.')) rules.push(rule)
  })
  return rules
}

describe('forced-colours classes', () => {
  it.each(Object.entries(forced))(
    '%s: every class generates a rule, in forced colours only',
    async (_, classes) => {
      const rules = await rulesOf(classes)
      expect(rules).toHaveLength(classes.split(' ').length)
      expect(rules.every(inForcedColors)).toBe(true)
    },
  )
})
