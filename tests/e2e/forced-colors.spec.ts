import { expect, test, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'
import { openStory } from './story'

/*
 * #293: forced colours (Windows High Contrast) drop box-shadows, so a focus ring drawn as one
 * vanishes there; they repaint an outline, a transparent one included. Components keep a
 * transparent outline on focus, which Tailwind 4's `outline-none` (`outline-style: none`) lost.
 * #294: on a chip the root draws that outline, inside its edge, clear of the title.
 */

test.use({ forcedColors: 'active', timezoneId: 'America/New_York' })

async function showStory(page: Page, story: string): Promise<void> {
  await openStory(page, story, { background: '09090b' })
}

function outlineStyle(el: Locator): Promise<string> {
  return el.evaluate((node) => getComputedStyle(node).outlineStyle)
}

test('a focused Button keeps an outline', async ({ page }) => {
  await showStory(page, 'inputs-button--default')
  const button = page.getByRole('button', { name: 'Button' })
  expect(await outlineStyle(button), 'at rest').toBe('none')
  await tabOnto(page, button)
  expect(await outlineStyle(button)).toBe('solid')
})

// The filled variants are drawn by their background alone, which forced colours replace.
for (const [story, name] of [
  ['default', 'Button'],
  ['destructive', 'Delete'],
  ['secondary', 'Secondary'],
] as const) {
  test(`a ${story} Button has a visible edge`, async ({ page }) => {
    await showStory(page, `inputs-button--${story}`)
    const edge = await page.getByRole('button', { name }).evaluate((node) => {
      const { borderTopStyle, borderTopWidth, borderTopColor } = getComputedStyle(node)
      const canvas = getComputedStyle(document.body).backgroundColor
      return { borderTopStyle, borderTopWidth, contrasts: borderTopColor !== canvas }
    })
    expect(edge).toEqual({ borderTopStyle: 'solid', borderTopWidth: '1px', contrasts: true })
  })
}

test('a focused chip outlines its root, inside its edge and clear of the title', async ({
  page,
}) => {
  await showStory(page, 'data-calendareventchip--focus-ring')
  const trigger = page.getByRole('button', { name: /^Default colour/ })
  const root = trigger.locator('xpath=..')
  expect(await outlineStyle(root), 'at rest').toBe('none')
  await tabOnto(page, trigger)
  expect(await outlineStyle(root)).toBe('solid')
  // One outline: the root's, drawn where `:has()` works, so the trigger drops its own.
  expect(await outlineStyle(trigger)).toBe('none')

  const { width, offset, bandInnerLeft, textLeft } = await root.evaluate((node) => {
    const cs = getComputedStyle(node)
    // The band's inner edge sits -offset inside the left edge; it runs `width` outward from there.
    const inner = node.getBoundingClientRect().left - parseFloat(cs.outlineOffset)
    const walker = document.createTreeWalker(node.querySelector('button')!, NodeFilter.SHOW_TEXT)
    let text: Node | null = walker.nextNode()
    while (text !== null && text.textContent!.trim() === '') text = walker.nextNode()
    const range = document.createRange()
    range.selectNodeContents(text!)
    return {
      width: cs.outlineWidth,
      offset: cs.outlineOffset,
      bandInnerLeft: inner,
      textLeft: range.getBoundingClientRect().left,
    }
  })
  // Width 2px at offset -2px: the band fills the 2px inside the edge and never leaves the chip.
  expect(width).toBe('2px')
  expect(offset).toBe('-2px')
  expect(textLeft).toBeGreaterThanOrEqual(bandInnerLeft)
})

/** Text sizes swept on NarrowTitles, px: the default 10 and a consumer's `text-sm` 14 (#311). */
const NARROW_FONTS_PX = [10, 14] as const
/** Widest chip swept, in em of the chip text: past where the title shows whole. */
const NARROW_MAX_EM = 4
/** Narrowest chip swept, px. */
const NARROW_MIN_PX = 8

test('a focused narrow chip keeps its visible title inside the outline (#311)', async ({
  page,
}) => {
  await showStory(page, 'data-calendareventchip--narrow-titles')
  const triggers = page.locator('[class*="[container-type:inline-size]"] > button')
  const count = await triggers.count()
  expect(count).toBeGreaterThan(0)
  let measured = 0
  const gaps: string[] = []
  for (let i = 0; i < count; i++) {
    // The whole width sweep runs in the page: one round trip per chip.
    const sweep = await triggers.nth(i).evaluate(
      (button, { fonts, min, maxEm }) => {
        const root = button.parentElement!
        const out: { w: number; font: number; gap: number }[] = []
        for (const font of fonts) {
          root.style.fontSize = `${font}px`
          for (let w = min; w <= maxEm * font; w++) {
            root.parentElement!.style.width = `${w}px`
            ;(button as HTMLElement).focus({ focusVisible: true })
            const cs = getComputedStyle(root)
            // The band's inner edge sits -offset inside the left edge; it runs `width` outward.
            const inner = root.getBoundingClientRect().left - parseFloat(cs.outlineOffset)
            const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
            for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
              if (n.textContent!.trim() === '') continue
              // Clipped away as `sr-only` does (absolute + Tailwind 4's clip-path, or a legacy
              // clip): drawn nowhere, no gap to clear.
              let hidden = false
              for (
                let a = n.parentElement;
                a !== null && a !== root.parentElement;
                a = a.parentElement
              ) {
                const style = getComputedStyle(a)
                if (
                  style.position === 'absolute' &&
                  (style.clipPath !== 'none' || style.clip !== 'auto')
                )
                  hidden = true
              }
              const range = document.createRange()
              range.selectNodeContents(n)
              const box = range.getClientRects()[0]
              if (hidden || box === undefined) continue
              out.push({ w, font, gap: box.left - inner })
            }
          }
        }
        return out
      },
      { fonts: NARROW_FONTS_PX, min: NARROW_MIN_PX, maxEm: NARROW_MAX_EM },
    )
    measured += sweep.length
    for (const { w, font, gap } of sweep) {
      if (gap < 0) gaps.push(`chip ${i} at ${w}px, ${font}px text: ${gap}`)
    }
  }
  expect(measured, 'some narrow widths show text').toBeGreaterThan(0)
  expect(gaps).toEqual([])
})

test('a focused menu item has an outline, and its siblings none', async ({ page }) => {
  await showStory(page, 'menus-dropdownmenu--default')
  await tabOnto(page, page.getByRole('button', { name: 'Open menu' }))
  await page.keyboard.press('Enter')
  const items = page.getByRole('menu').getByRole('menuitem')
  await expect(items.first()).toBeFocused()
  expect(await outlineStyle(items.first())).toBe('solid')
  expect(await outlineStyle(items.nth(1))).toBe('none')
})

/*
 * #308: the same for the parts that hid the outline with `focus:outline-none` or a bare
 * `outline-none` (Tailwind 3 outlined every instance of the latter, focused or not).
 */
test('a focused select item has an outline, and its siblings none', async ({ page }) => {
  await showStory(page, 'inputs-select--default')
  await tabOnto(page, page.getByRole('combobox', { name: 'Select a fruit' }))
  await page.keyboard.press('Enter')
  const options = page.getByRole('option')
  await expect(options.first()).toBeFocused()
  expect(await outlineStyle(options.first())).toBe('solid')
  expect(await outlineStyle(options.nth(1))).toBe('none')
})

test('the selected command item has an outline, and its siblings none', async ({ page }) => {
  await showStory(page, 'menus-command--default')
  const input = page.getByRole('combobox')
  await input.focus()
  const options = page.getByRole('option')
  await page.keyboard.press('ArrowDown')
  // cmdk never moves focus off the input: the outline follows `aria-selected`.
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  expect(await outlineStyle(options.nth(1))).toBe('solid')
  expect(await outlineStyle(options.first())).toBe('none')
})

test('a focused command input outlines its row, inside the clipping root', async ({ page }) => {
  await showStory(page, 'menus-command--default')
  const input = page.getByRole('combobox')
  const row = input.locator('xpath=..')
  expect(await outlineStyle(row), 'at rest').toBe('none')
  await input.focus()
  expect(await outlineStyle(row)).toBe('solid')
  expect(await row.evaluate((node) => getComputedStyle(node).outlineOffset)).toBe('-2px')
  // One outline: the row's, since the input meets the root's clipped top edge.
  expect(await outlineStyle(input)).toBe('none')
})

test('a focused data-table sort button keeps an outline', async ({ page }) => {
  await showStory(page, 'data-datatable--default')
  const sort = page.getByRole('columnheader').getByRole('button').first()
  expect(await outlineStyle(sort), 'at rest').toBe('none')
  await tabOnto(page, sort)
  expect(await outlineStyle(sort)).toBe('solid')
})

test('a focused badge keeps an outline', async ({ page }) => {
  await showStory(page, 'display-badge--default')
  const badge = page.getByText('New', { exact: true })
  expect(await outlineStyle(badge), 'at rest').toBe('none')
  // A badge takes focus only where a consumer makes it focusable; its `focus:` styles then apply.
  await badge.evaluate((node) => {
    ;(node as HTMLElement).tabIndex = 0
    ;(node as HTMLElement).focus()
  })
  expect(await outlineStyle(badge)).toBe('solid')
})

/*
 * #318: popover and hover-card content carried a bare `outline-none`, which Tailwind 3 compiled
 * to a transparent outline on every instance, so forced colours drew one around each open box
 * beside its own border. The content outlines only when it holds keyboard focus itself.
 */

/** How many elements in `root`'s subtree, `root` included, draw an outline. */
function outlinedCount(root: Locator): Promise<number> {
  return root.evaluate(
    (node) =>
      [node, ...node.querySelectorAll('*')].filter(
        (el) => getComputedStyle(el).outlineStyle !== 'none',
      ).length,
  )
}

test('open popover content draws no outline while a child holds focus (#318)', async ({ page }) => {
  await showStory(page, 'menus-combobox--default')
  await tabOnto(page, page.getByRole('button', { name: 'Select framework…' }))
  await page.keyboard.press('Enter')
  const content = page.getByRole('dialog')
  // Radix moves focus to the first tabbable child: the command input.
  await expect(content.getByRole('combobox')).toBeFocused()
  expect(await outlineStyle(content)).toBe('none')
})

test('keyboard-focused popover content draws exactly one outline, its own (#318)', async ({
  page,
}) => {
  await showStory(page, 'overlays-popover--default')
  await tabOnto(page, page.getByRole('button', { name: 'Open popover' }))
  await page.keyboard.press('Enter')
  const content = page.getByRole('dialog')
  // Nothing in it is tabbable, so Radix focuses the content box itself.
  await expect(content).toBeFocused()
  expect(await outlineStyle(content)).toBe('solid')
  expect(await outlinedCount(content)).toBe(1)
})

test('pointer-opened popover content draws no outline (#318)', async ({ page }) => {
  await showStory(page, 'overlays-popover--default')
  await page.getByRole('button', { name: 'Open popover' }).click()
  const content = page.getByRole('dialog')
  // Focused by script after a click: not `:focus-visible`, as in normal mode, so no ring.
  await expect(content).toBeFocused()
  expect(await outlinedCount(content)).toBe(0)
})

test('open hover-card content draws no outline (#318)', async ({ page }) => {
  await showStory(page, 'overlays-hovercard--default')
  await page.getByText('@crawfordyoung').hover()
  const content = page.locator('[data-radix-popper-content-wrapper] > *')
  await expect(content).toHaveAttribute('data-state', 'open')
  expect(await outlinedCount(content)).toBe(0)
  // It takes focus only where a consumer makes it focusable: an outline then, and only one.
  await content.evaluate((node) => {
    ;(node as HTMLElement).tabIndex = -1
    // A script focus with no prior pointer interaction matches :focus-visible.
    ;(node as HTMLElement).focus()
  })
  expect(await outlineStyle(content)).toBe('solid')
  expect(await outlinedCount(content)).toBe(1)
})

/*
 * #342: forced colours repaint `bg-primary` / `bg-accent-subtle` as Canvas and the `bg-current`
 * marked dot too, so MiniMonth's selected, in-range and marked days looked like plain days.
 * Each keeps a cue in system colours; borders only appear here, so normal mode never shifts.
 */
test('MiniMonth selected, in-range and marked days keep a distinct cue (#342)', async ({
  page,
}) => {
  await showStory(page, 'inputs-minimonth--default')
  const cues = await page.evaluate(() => {
    const read = (sel: string) => {
      const el = document.querySelector<HTMLElement>(sel)!
      const cs = getComputedStyle(el)
      const dot = el.querySelector('span')
      return {
        border: `${cs.borderTopWidth} ${cs.borderTopStyle}`,
        borderColor: cs.borderTopColor,
        background: cs.backgroundColor,
        size: `${el.offsetWidth}x${el.offsetHeight}`,
        dot: dot ? getComputedStyle(dot).backgroundColor : null,
      }
    }
    return {
      plain: read('[data-date]:not([aria-pressed="true"]):not([data-in-range]):not([data-marked])'),
      selected: read('[aria-pressed="true"]'),
      range: read('[data-in-range]:not([aria-pressed="true"])'),
      marked: read('[data-marked]:not([data-in-range])'),
    }
  })
  expect(cues.plain.border).toBe('0px solid')
  expect(cues.selected.border).toBe('2px solid')
  expect(cues.range.border).toBe('1px dashed')
  expect(cues.selected.border).not.toBe(cues.range.border)
  expect(cues.range.borderColor).not.toBe('rgba(0, 0, 0, 0)')
  // The dot is not repainted to the Canvas the button sits on.
  expect(cues.marked.dot).not.toBeNull()
  expect(cues.marked.dot).not.toBe(cues.marked.background)
  expect(cues.marked.dot).not.toBe('rgba(0, 0, 0, 0)')
  // Same box as a plain day: the cue draws inside it.
  expect(cues.selected.size).toBe(cues.plain.size)
  expect(cues.range.size).toBe(cues.plain.size)
})
