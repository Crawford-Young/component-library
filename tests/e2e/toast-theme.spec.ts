import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** Sonner picks its own light/dark from the system setting; the app's theme must win. */
const THEMES = [
  { theme: 'dark', background: '!hex(09090b)' },
  { theme: 'light', background: '!hex(ffffff)' },
] as const
const SYSTEMS = ['light', 'dark'] as const

async function showToast(page: Page, story: string, background: string): Promise<void> {
  await page.goto(
    `/iframe.html?id=overlays-toast--${story}&viewMode=story&globals=backgrounds.value:${background}`,
  )
  await page.getByRole('button', { name: 'Show toast' }).click()
  await expect(page.locator('[data-sonner-toast][data-mounted=true]')).toBeVisible()
}

/** Resolves token names to the colour the browser computes for them. */
async function tokens<T extends string>(
  page: Page,
  names: readonly T[],
): Promise<Record<T, string>> {
  return page.evaluate((list) => {
    const probe = document.createElement('i')
    document.body.append(probe)
    const out = list.map((name) => {
      probe.style.color = `rgb(var(--${name}))`
      return [name, getComputedStyle(probe).color]
    })
    probe.remove()
    return Object.fromEntries(out)
  }, names) as Promise<Record<T, string>>
}

for (const { theme, background } of THEMES) {
  for (const system of SYSTEMS) {
    test.describe(`${theme} app on a ${system} system`, () => {
      test.use({ colorScheme: system, contextOptions: { reducedMotion: 'reduce' } })

      test('the toast and its parts use the app tokens', async ({ page }) => {
        await showToast(page, 'with-actions', background)
        const t = await tokens(page, [
          'surface',
          'foreground',
          'border',
          'muted',
          'muted-foreground',
          'accent',
          'accent-foreground',
        ])
        const card = page.locator('[data-sonner-toast]')
        await expect(card).toHaveCSS('background-color', t.surface)
        await expect(card).toHaveCSS('color', t.foreground)
        await expect(card).toHaveCSS('border-top-color', t.border)
        await expect(card.locator('[data-description]')).toHaveCSS('color', t['muted-foreground'])
        await expect(card.locator('[data-action]')).toHaveCSS('background-color', t.accent)
        await expect(card.locator('[data-action]')).toHaveCSS('color', t['accent-foreground'])
        await expect(card.locator('[data-cancel]')).toHaveCSS('background-color', t.muted)
        await expect(card.locator('[data-cancel]')).toHaveCSS('color', t['muted-foreground'])
        const close = card.locator('[data-close-button]')
        await close.hover()
        await expect(close).toHaveCSS('background-color', t.muted)
        await expect(close).toHaveCSS('color', t.foreground)
        const { violations } = await new AxeBuilder({ page })
          .include('[data-sonner-toast]')
          .analyze()
        expect(violations).toEqual([])
      })

      test("a consumer's own styles win, and the rest stays on the tokens", async ({ page }) => {
        await showToast(page, 'custom-options', background)
        const t = await tokens(page, ['surface', 'muted-foreground', 'info', 'accent-subtle'])
        const card = page.locator('[data-sonner-toast]')
        await expect(card).toHaveCSS('background-color', t.surface)
        await expect(card.locator('[data-description]')).toHaveCSS('color', t['muted-foreground'])
        await expect(card.locator('[data-action]')).toHaveCSS('background-color', t.info)
        await expect(card.locator('[data-cancel]')).toHaveCSS(
          'background-color',
          t['accent-subtle'],
        )
      })

      test('custom content sits on the token card colour', async ({ page }) => {
        await showToast(page, 'custom-content', background)
        const t = await tokens(page, ['surface', 'foreground'])
        const card = page.locator('[data-sonner-toast]')
        await expect(card).toHaveCSS('background-color', t.surface)
        await expect(card).toHaveCSS('color', t.foreground)
      })

      test('rich colours keep their own tone', async ({ page }) => {
        await showToast(page, 'rich-colors', background)
        const t = await tokens(page, ['surface', 'muted-foreground'])
        const card = page.locator('[data-sonner-toast]')
        await expect(card).not.toHaveCSS('background-color', t.surface)
        const tone = await card.evaluate((el) => getComputedStyle(el).color)
        await expect(card.locator('[data-description]')).toHaveCSS('color', tone)
      })
    })
  }
}
