// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import { describe, expect, it } from 'vitest'
import { buttonVariants } from '@/components/ui/button'
import { cn } from './utils'
import {
  CHILD_FOCUS_BANDS,
  FOCUS_BANDS,
  FOCUS_OUTLINE,
  HAS_HANDOFF,
  MENU_ITEM_FOCUS_OUTLINE,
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
  ])('%s gives way to a consumer outline colour', async (_, constant, variant) => {
    const merged = cn(constant, `${variant}outline-ring`)
    expect(await outlineColours(merged)).toEqual(['rgb(var(--ring) / 1)'])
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
