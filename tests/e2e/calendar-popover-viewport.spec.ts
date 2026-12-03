import { expect, test } from '@playwright/test'

// #206: the event chip popover must stay inside the viewport at phone width, and keep its
// desktop placement (beside the chip) where there is room. Real layout only — happy-dom has
// no geometry, so this lives in e2e, read back with getBoundingClientRect.
const STORY = '/iframe.html?id=data-weekcalendarview--phone-width&viewMode=story'
const CHIPS = ['Sunday run', 'Midweek sync', 'Saturday market'] as const
const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }

interface Placement {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  readonly side: string | null
  readonly vw: number
  readonly vh: number
}

async function openPopover(
  page: import('@playwright/test').Page,
  title: string,
): Promise<Placement> {
  await page.getByRole('button', { name: new RegExp(`^${title}`) }).click()
  const dialog = page.getByRole('dialog', { name: title })
  await expect(dialog).toHaveAttribute('data-state', 'open')
  // Let Radix's positioning settle (it measures after mount) before reading the rect.
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const placement = await dialog.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      side: el.getAttribute('data-side'),
      vw: window.innerWidth,
      vh: window.innerHeight,
    }
  })
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  return placement
}

test.describe('CalendarEventChip popover placement (#206)', () => {
  for (const title of CHIPS) {
    test(`stays inside a 390px viewport: ${title}`, async ({ page }) => {
      await page.setViewportSize(PHONE)
      await page.goto(STORY)
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      const p = await openPopover(page, title)
      expect(p.left).toBeGreaterThanOrEqual(0)
      expect(p.right).toBeLessThanOrEqual(p.vw)
      expect(p.top).toBeGreaterThanOrEqual(0)
      expect(p.bottom).toBeLessThanOrEqual(p.vh)
    })
  }

  test('opens beside the chip on desktop', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await page.goto(STORY)
    await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
    for (const title of CHIPS) {
      const p = await openPopover(page, title)
      expect(['right', 'left']).toContain(p.side)
      expect(p.left).toBeGreaterThanOrEqual(0)
      expect(p.right).toBeLessThanOrEqual(p.vw)
    }
  })
})
