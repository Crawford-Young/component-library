import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

/*
 * axe ships `target-size` (WCAG 2.5.8) disabled; these helpers turn it on and make sure it actually
 * measured something (#470). Where axe can't size a target (a split continuation strip: "Element
 * size could not be accurately determined due to overflow content") it files the node under
 * `incomplete`, not `violations`, so `violations == []` alone can pass a 4px target.
 */

type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>

export const TARGET_SIZE = 'target-size'

/** An axe run with `target-size` turned on. */
export function axeWithTargetSize(page: Page): AxeBuilder {
  return new AxeBuilder({ page }).options({ rules: { [TARGET_SIZE]: { enabled: true } } })
}

/** How many targets axe measured and passed. */
export function targetSizePasses(results: AxeResults): number {
  return results.passes
    .filter((rule) => rule.id === TARGET_SIZE)
    .reduce((n, rule) => n + rule.nodes.length, 0)
}

/**
 * axe measured something and every target it found: at least one `target-size` pass, and no
 * `target-size` node came back incomplete.
 */
export function expectTargetSizeMeasured(results: AxeResults): void {
  expect(targetSizePasses(results), 'axe measured no targets').toBeGreaterThan(0)
  const unmeasured = results.incomplete
    .filter((rule) => rule.id === TARGET_SIZE)
    .flatMap((rule) =>
      rule.nodes.map(
        (node) => `${node.target.join(' ')}: ${node.any.map((check) => check.message).join('; ')}`,
      ),
    )
  expect(unmeasured, 'axe could not measure these targets').toEqual([])
}
