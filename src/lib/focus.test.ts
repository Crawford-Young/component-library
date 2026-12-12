// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import { describe, expect, it } from 'vitest'
import { buttonVariants } from '@/components/ui/button'
import { Command, CommandInput } from '@/components/ui/command'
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
 * repaint only outlines. Tailwind 3's `outline-none` is a 2px transparent outline, which they
 * repaint. Consumers compile the library's classes with either major.
 */

const SRC = join(__dirname, '..')

function sourceFiles(): string[] {
  return (readdirSync(SRC, { recursive: true }) as string[]).filter(
    (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
  )
}

/** The repo's Tailwind 3 output for `classes`, whitespace collapsed; `ring` as the preset has it. */
async function compile(classes: string): Promise<string> {
  const result = await postcss([
    tailwindcss({
      content: [{ raw: classes }],
      theme: { extend: { colors: { ring: 'rgb(var(--ring) / <alpha-value>)' } } },
      corePlugins: { preflight: false },
    }),
  ]).process('@tailwind utilities;', { from: undefined })
  return result.css.replace(/\s+/g, ' ')
}

/** `css` gives `selector` a solid 2px transparent outline at `offset`. */
function expectTransparentOutline(css: string, selector: string, offset: string): void {
  for (const declaration of [
    'outline-style: solid',
    'outline-width: 2px',
    'outline-color: transparent',
    `outline-offset: ${offset}`,
  ]) {
    expect(css).toContain(`${selector} { ${declaration} }`)
  }
}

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

  /*
   * #308: a bare `outline-none` is no outline at all under Tailwind 4, and under Tailwind 3 an
   * outline forced colours draw on every instance, focused or not. Focusable parts say when they
   * show one; the allowlist holds the parts that need none.
   */
  const BARE_OUTLINE_NONE: Readonly<Record<string, string>> = {
    // Radix focuses the content box itself (tabindex -1) when it holds nothing tabbable as it
    // opens, on pointer-down on its padding, and (modal) when a focused child is removed. Normal
    // mode shows no ring there either, and its `border` is repainted in forced colours.
    [join('components', 'ui', 'popover', 'popover.tsx')]: 'focus container, bordered',
    // Radix's hover-card content has no tabindex: it never takes focus.
    [join('components', 'ui', 'hover-card', 'hover-card.tsx')]: 'not focusable',
  }

  /** The file's source with comments dropped; `//` counts only at a line start or after a space. */
  function withoutComments(source: string): string {
    return source.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '$1')
  }

  it('no focusable part carries a bare `outline-none` (#308)', () => {
    const offenders = sourceFiles().filter((f) =>
      /(?<![\w:[-])outline-none\b/.test(withoutComments(readFileSync(join(SRC, f), 'utf8'))),
    )
    expect(offenders.sort()).toEqual(Object.keys(BARE_OUTLINE_NONE).sort())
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

  it('FOCUS_OUTLINE keeps a 2px transparent outline on focus, as v3 `outline-none` did', async () => {
    const css = await compile(FOCUS_OUTLINE)
    expectTransparentOutline(css, ':focus-visible', '2px')
    // v3 `outline-none` (`outline: 2px solid transparent; outline-offset: 2px`), longhand: those
    // four declarations and nothing else.
    expect(css.match(/\{/g)).toHaveLength(4)
  })

  it('MENU_ITEM_FOCUS_OUTLINE draws the transparent outline on the focused item only', async () => {
    expectTransparentOutline(await compile(MENU_ITEM_FOCUS_OUTLINE), ':focus', '-2px')
  })

  it('ANY_FOCUS_OUTLINE is v3 `focus:outline-none` spelled out, on any focus (#308)', async () => {
    const css = await compile(ANY_FOCUS_OUTLINE)
    expectTransparentOutline(css, ':focus', '2px')
    expect(css.match(/\{/g)).toHaveLength(4)
  })

  it('SELECTED_ITEM_OUTLINE outlines the cmdk item `data-selected` marks, inside its box (#308)', async () => {
    expectTransparentOutline(await compile(SELECTED_ITEM_OUTLINE), '[data-selected="true"]', '-2px')
  })

  it('CHILD_INPUT_FOCUS_OUTLINE outlines the row of a focused input, inside its edge (#308)', async () => {
    const css = await compile(CHILD_INPUT_FOCUS_OUTLINE)
    expectTransparentOutline(css, ':has(input:focus-visible)', '-2px')
  })
})

/*
 * A consumer's own focus outline colour must win: `cn` (twMerge) drops the library's transparent
 * colour only when it is a standard `outline-*` utility it can group (#293 review).
 */
describe('consumer focus outline overrides', () => {
  /** Every outline-colour declaration the compiled `classes` leave on the element. */
  async function outlineColours(classes: string): Promise<string[]> {
    const css = await compile(classes)
    return [...css.matchAll(/outline(?:-color)?: ([^;}]*?)\s*[;}]/g)]
      .map((m) => m[1].trim())
      .filter((v) => /transparent|var\(--ring\)/.test(v))
  }

  it('a Button keeps the consumer outline colour', async () => {
    const merged = cn(buttonVariants(), 'focus-visible:outline focus-visible:outline-ring')
    expect(await outlineColours(merged)).toEqual(['rgb(var(--ring) / 1)'])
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
    expect(await outlineColours(merged)).toEqual(['rgb(var(--ring) / 1)'])
  })
})

describe('CommandInput outline (#308)', () => {
  /** The class attribute CommandInput puts on its input, given the consumer `className`. */
  function inputClasses(className?: string): string {
    const html = renderToStaticMarkup(
      createElement(Command, null, createElement(CommandInput, { className })),
    )
    return /<input[^>]*? class="([^"]*)"/.exec(html)?.[1] ?? ''
  }

  it('a consumer focus outline is not suppressed outside forced colours', async () => {
    const css = await compile(inputClasses('focus-visible:outline focus-visible:outline-ring'))
    // Every rule that sets `outline-style: none` is behind the forced-colours media query.
    const noneRules = css.match(/[^}]*outline-style: none[^}]*/g) ?? []
    for (const rule of noneRules) expect(rule).toMatch(/forced-colors: active/)
    expect(css).toContain(':focus-visible { outline-color: rgb(var(--ring) / 1) }')
  })

  it('hands the outline to the row only in forced colours where `:has()` works', async () => {
    const css = await compile(inputClasses())
    expect(css).toMatch(/@supports selector\(:has\(\*\)\)[^@]*@media \(forced-colors: active\)/)
  })
})

describe('calendar focus bands (#288, #294, #304)', () => {
  const BANDS = '--tw-shadow: inset 0 0 0 1px rgb(var(--ring)),inset 0 0 0 3px currentColor;'

  it('FOCUS_BANDS draws two inset bands and an inset transparent outline', async () => {
    const css = await compile(FOCUS_BANDS)
    expect(css).toContain(`:focus-visible { ${BANDS}`)
    expectTransparentOutline(css, ':focus-visible', '-2px')
  })

  it('CHILD_FOCUS_BANDS draws the bands for a focused child, the outline only in forced colours', async () => {
    const css = await compile(CHILD_FOCUS_BANDS)
    expect(css).toContain(`:has(>button:focus-visible) { ${BANDS}`)
    const at = css.indexOf('@media (forced-colors: active)')
    expect(at).toBeGreaterThan(0)
    expect(css.slice(0, at)).not.toContain('outline')
    const forced = css.slice(at)
    expectTransparentOutline(forced, ':has(>button:focus-visible)', '-2px')
  })

  it('HAS_HANDOFF drops the bands and outline only where `:has()` is supported', async () => {
    const css = await compile(HAS_HANDOFF)
    expect(css.startsWith('@supports selector(:has(*))')).toBe(true)
    expect(css).toMatch(/:focus-visible \{ outline-style: none \}/)
    expect(css).toMatch(/:focus-visible \{ --tw-shadow: 0 0 #0000;/)
  })
})
