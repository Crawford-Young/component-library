// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AtRule, Node, Root, Rule } from 'postcss'
import { describe, expect, it } from 'vitest'
import { buttonVariants } from '@/components/ui/button'
import { Command, CommandInput } from '@/components/ui/command'
import { compileTailwind } from '../../tests/unit/compile-tailwind'
import { cn } from './utils'
import {
  ANY_FOCUS_OUTLINE,
  CHILD_FOCUS_BANDS,
  CHILD_INPUT_FOCUS_OUTLINE,
  FOCUS_BANDS,
  FOCUS_OUTLINE,
  HAS_HANDOFF,
  MENU_ITEM_FOCUS_OUTLINE,
  SELECTED_ITEM_OUTLINE,
} from './focus'

/*
 * #293: Tailwind 4's `outline-none` is `outline-style: none`, so a focus ring drawn as a box-shadow
 * left nothing for forced colours (Windows High Contrast) to show: they drop box-shadows and
 * repaint only outlines, a transparent one included.
 */

const SRC = join(__dirname, '..')

function sourceFiles(): string[] {
  return (readdirSync(SRC, { recursive: true }) as string[]).filter(
    (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
  )
}

/** A Tailwind 4 consumer's utilities for `classes`, with the library preset as its `@config`. */
async function compile(classes: string): Promise<Root> {
  return compileTailwind(
    `@import 'tailwindcss/utilities.css' source(none);
     @config './fixtures/consumer.tailwind.config.ts';
     @source inline(${JSON.stringify(classes)});`,
  )
}

/** Every style rule in `root`, outside keyframes, `@property` and the `properties` layer. */
function utilityRules(root: Root): Rule[] {
  const rules: Rule[] = []
  root.walkRules((rule) => {
    if (!within(rule, (at) => ['keyframes', 'layer', 'property'].includes(at.name)))
      rules.push(rule)
  })
  return rules
}

/** Whether an at-rule around `rule` passes `test`. */
function within(rule: Rule, test: (at: AtRule) => boolean): boolean {
  for (let p: Node['parent'] = rule.parent; p && p.type !== 'root'; p = p.parent) {
    if (p.type === 'atrule' && test(p as AtRule)) return true
  }
  return false
}

/** The declarations of every rule in `rules` whose selector ends with `suffix`, by property. */
function declarations(rules: Rule[], suffix: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const rule of rules.filter((r) => r.selector.endsWith(suffix))) {
    rule.walkDecls((decl) => {
      found[decl.prop] = decl.value
    })
  }
  return found
}

/** `--tw-outline-style` starts solid, so a width utility alone draws a solid outline. */
function expectSolidOutlineStyle(root: Root): void {
  let initial: string | undefined
  root.walkAtRules('property', (at) => {
    if (at.params === '--tw-outline-style') {
      at.walkDecls('initial-value', (decl) => {
        initial = decl.value
      })
    }
  })
  expect(initial).toBe('solid')
}

/** `rules` give `suffix` a solid 2px transparent outline at `offset`, and nothing else. */
function expectTransparentOutline(root: Root, rules: Rule[], suffix: string, offset: string): void {
  expect(declarations(rules, suffix)).toEqual({
    'outline-style': 'var(--tw-outline-style)',
    'outline-width': '2px',
    'outline-color': 'transparent',
    'outline-offset': offset,
  })
  expectSolidOutlineStyle(root)
}

const INSET_2PX = 'calc(2px * -1)'

describe('focus outlines under forced colours (#293)', () => {
  it('no component hides its focus outline with `focus-visible:outline-none`', () => {
    const offenders = sourceFiles().filter((f) =>
      readFileSync(join(SRC, f), 'utf8').includes('focus-visible:outline-none'),
    )
    expect(offenders).toEqual([])
  })

  it('no component hides its focus outline with `focus:outline-none` (#308)', () => {
    const offenders = sourceFiles().filter((f) =>
      /focus(?:-within)?:outline-none/.test(readFileSync(join(SRC, f), 'utf8')),
    )
    expect(offenders).toEqual([])
  })

  /** The file's source with comments dropped; `//` counts only at a line start or after a space. */
  function withoutComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1')
  }

  /*
   * #308: a bare `outline-none` is no outline at all, so nothing for forced colours to repaint on
   * focus. #318: under Tailwind 3 it outlined every open popover and hover card, beside their own
   * border; no part is exempt.
   */
  it('no part carries a bare `outline-none` (#308, #318)', () => {
    const offenders = sourceFiles().filter((f) =>
      /(?<![\w:[-])outline-none\b/.test(withoutComments(readFileSync(join(SRC, f), 'utf8'))),
    )
    expect(offenders).toEqual([])
  })

  it('`[outline-style:none]` is only ever behind a `:has()` support check (#308)', () => {
    // The guarded command input and HAS_HANDOFF: the only two, both gated on `:has()`.
    const GUARDED = 'supports-[selector(:has(*))]:'
    const offenders = sourceFiles().flatMap((f) =>
      (
        withoutComments(readFileSync(join(SRC, f), 'utf8')).match(/\S*\[outline-style:none\]/g) ??
        []
      )
        .filter((token) => !token.replace(/^['"`]/, '').startsWith(GUARDED))
        .map((token) => `${f}: ${token}`),
    )
    expect(offenders).toEqual([])
  })

  it('FOCUS_OUTLINE keeps a 2px transparent outline on focus, and sets nothing else', async () => {
    const root = await compile(FOCUS_OUTLINE)
    const rules = utilityRules(root)
    expectTransparentOutline(root, rules, ':focus-visible', '2px')
    expect(rules.every((r) => r.selector.endsWith(':focus-visible'))).toBe(true)
  })

  it('MENU_ITEM_FOCUS_OUTLINE draws the transparent outline on the focused item only', async () => {
    const root = await compile(MENU_ITEM_FOCUS_OUTLINE)
    expectTransparentOutline(root, utilityRules(root), ':focus', INSET_2PX)
  })

  it('ANY_FOCUS_OUTLINE is FOCUS_OUTLINE on any focus (#308)', async () => {
    const root = await compile(ANY_FOCUS_OUTLINE)
    const rules = utilityRules(root)
    expectTransparentOutline(root, rules, ':focus', '2px')
    expect(rules.every((r) => r.selector.endsWith(':focus'))).toBe(true)
  })

  it('SELECTED_ITEM_OUTLINE outlines the cmdk item `data-selected` marks, inside its box (#308)', async () => {
    const root = await compile(SELECTED_ITEM_OUTLINE)
    expectTransparentOutline(root, utilityRules(root), '[data-selected="true"]', INSET_2PX)
  })

  it('CHILD_INPUT_FOCUS_OUTLINE outlines the row of a focused input, inside its edge (#308)', async () => {
    const root = await compile(CHILD_INPUT_FOCUS_OUTLINE)
    expectTransparentOutline(root, utilityRules(root), ':has(:is(input:focus-visible))', INSET_2PX)
  })
})

/*
 * A consumer's own focus outline colour must win: `cn` (twMerge) drops the library's transparent
 * colour only when it is a standard `outline-*` utility it can group (#293 review).
 */
describe('consumer focus outline overrides', () => {
  const RING = 'rgb(var(--ring) / 1)'

  /** Every transparent or ring outline colour the compiled `classes` leave on the element. */
  async function outlineColours(classes: string): Promise<string[]> {
    const colours: string[] = []
    for (const rule of utilityRules(await compile(classes))) {
      rule.walkDecls(/^outline(?:-color)?$/, (decl) => {
        if (/transparent|var\(--ring\)/.test(decl.value)) colours.push(decl.value)
      })
    }
    return colours
  }

  it('a Button keeps the consumer outline colour', async () => {
    const merged = cn(buttonVariants(), 'focus-visible:outline focus-visible:outline-ring')
    expect(await outlineColours(merged)).toEqual([RING])
  })

  it.each([
    ['FOCUS_OUTLINE', FOCUS_OUTLINE, 'focus-visible:'],
    ['FOCUS_BANDS', FOCUS_BANDS, 'focus-visible:'],
    ['MENU_ITEM_FOCUS_OUTLINE', MENU_ITEM_FOCUS_OUTLINE, 'focus:'],
    ['ANY_FOCUS_OUTLINE', ANY_FOCUS_OUTLINE, 'focus:'],
    ['SELECTED_ITEM_OUTLINE', SELECTED_ITEM_OUTLINE, 'data-[selected=true]:'],
    ['CHILD_INPUT_FOCUS_OUTLINE', CHILD_INPUT_FOCUS_OUTLINE, 'has-[input:focus-visible]:'],
  ])('%s gives way to a consumer outline colour', async (_, constant, variant) => {
    const merged = cn(constant, `${variant}outline-ring`)
    expect(await outlineColours(merged)).toEqual([RING])
  })
})

/** Whether `rule` sits in the forced-colours media query. */
const inForcedColors = (rule: Rule): boolean =>
  within(rule, (at) => at.name === 'media' && at.params === '(forced-colors: active)')

/** Whether `rule` sits behind the `:has()` support check. */
const behindHasCheck = (rule: Rule): boolean =>
  within(rule, (at) => at.name === 'supports' && at.params === 'selector(:has(*))')

/** The rules that set `prop` to `value`, in source order. */
function rulesSetting(rules: Rule[], prop: string, value: string): Rule[] {
  return rules.filter((rule) => {
    let found = false
    rule.walkDecls(prop, (decl) => {
      if (decl.value === value) found = true
    })
    return found
  })
}

describe('CommandInput outline (#308)', () => {
  /** The class attribute CommandInput puts on its input, given the consumer `className`. */
  function inputClasses(className?: string): string {
    const html = renderToStaticMarkup(
      createElement(Command, null, createElement(CommandInput, { className })),
    )
    return /<input[^>]*? class="([^"]*)"/.exec(html)?.[1] ?? ''
  }

  it('a consumer focus outline is not suppressed outside forced colours', async () => {
    const rules = utilityRules(
      await compile(inputClasses('focus-visible:outline focus-visible:outline-ring')),
    )
    const noneRules = rulesSetting(rules, 'outline-style', 'none')
    expect(noneRules.length).toBeGreaterThan(0)
    expect(noneRules.every(inForcedColors)).toBe(true)
    expect(declarations(rules, ':focus-visible')['outline-color']).toBe('rgb(var(--ring) / 1)')
  })

  it('hands the outline to the row only in forced colours where `:has()` works', async () => {
    const rules = utilityRules(await compile(inputClasses()))
    const [handoff] = rulesSetting(rules, 'outline-style', 'none')
    expect(handoff && inForcedColors(handoff) && behindHasCheck(handoff)).toBe(true)
    // Emitted after the input's own outline, so it wins on the same element.
    const [own] = rulesSetting(rules, 'outline-style', 'var(--tw-outline-style)')
    expect(rules.indexOf(handoff!)).toBeGreaterThan(rules.indexOf(own!))
  })
})

describe('calendar focus bands (#288, #294, #304)', () => {
  const BANDS =
    'inset 0 0 0 1px var(--tw-shadow-color, rgb(var(--ring))), ' +
    'inset 0 0 0 3px var(--tw-shadow-color, currentColor)'

  it('FOCUS_BANDS draws two inset bands and an inset transparent outline', async () => {
    const root = await compile(FOCUS_BANDS)
    const rules = utilityRules(root)
    expect(rulesSetting(rules, '--tw-shadow', BANDS).map((r) => r.selector)).toEqual([
      expect.stringMatching(/:focus-visible$/),
    ])
    const outline = rules.filter((r) => !rulesSetting([r], '--tw-shadow', BANDS).length)
    expectTransparentOutline(root, outline, ':focus-visible', INSET_2PX)
  })

  it('CHILD_FOCUS_BANDS draws the bands for a focused child, the outline only in forced colours', async () => {
    const root = await compile(CHILD_FOCUS_BANDS)
    const rules = utilityRules(root)
    expect(rulesSetting(rules, '--tw-shadow', BANDS).map((r) => r.selector)).toEqual([
      expect.stringMatching(/:has\( > button:focus-visible\)$/),
    ])
    const forced = rules.filter(inForcedColors)
    expect(
      rules.filter((r) => !inForcedColors(r)).every((r) => !/outline/.test(r.toString())),
    ).toBe(true)
    expectTransparentOutline(root, forced, ':has( > button:focus-visible)', INSET_2PX)
  })

  it('HAS_HANDOFF drops the bands and outline only where `:has()` is supported', async () => {
    const rules = utilityRules(await compile(HAS_HANDOFF))
    expect(rules.length).toBeGreaterThan(0)
    expect(rules.every(behindHasCheck)).toBe(true)
    expect(declarations(rules, ':focus-visible')).toMatchObject({
      'outline-style': 'none',
      '--tw-shadow': '0 0 #0000',
    })
  })

  it('HAS_HANDOFF wins over FOCUS_BANDS on the same element', async () => {
    const rules = utilityRules(await compile(`${FOCUS_BANDS} ${HAS_HANDOFF}`))
    const index = (prop: string, value: string): number =>
      rules.indexOf(rulesSetting(rules, prop, value)[0]!)
    expect(index('outline-style', 'none')).toBeGreaterThan(
      index('outline-style', 'var(--tw-outline-style)'),
    )
    expect(index('--tw-shadow', '0 0 #0000')).toBeGreaterThan(index('--tw-shadow', BANDS))
  })
})
