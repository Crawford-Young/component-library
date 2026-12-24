import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * WebKit can paint its own themed control over a native select's background, which left the
 * calendar toolbar's and DataTable's selects near-white on white in dark mode. The native look must
 * stay off, and our own chevron must sit inside the box, clear of the text.
 */
const SELECTS = [
  { story: 'data-weekcalendarview--default', name: 'Month' },
  { story: 'data-weekcalendarview--default', name: 'Year' },
  { story: 'data-datatable--with-page-size-selector', name: 'Rows per page' },
]

for (const { story, name } of SELECTS) {
  test(`${name}: draws its own select box and chevron`, async ({ page }) => {
    await openStory(page, story)
    const select = page.getByRole('combobox', { name })
    await expect(select).toBeVisible()
    const m = await select.evaluate((el) => {
      const chevron = el.parentElement?.querySelector('svg')
      const box = el.getBoundingClientRect()
      const icon = chevron?.getBoundingClientRect()
      const contentRight = box.right - parseFloat(getComputedStyle(el).paddingRight)
      return {
        appearance: getComputedStyle(el).appearance,
        iconInside: icon !== undefined && icon.width > 0 && icon.right <= box.right,
        iconClearOfText: icon !== undefined && icon.left >= contentRight,
      }
    })
    expect(m).toEqual({ appearance: 'none', iconInside: true, iconClearOfText: true })
  })
}

test('the chevron takes the system text colour in forced colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
  await openStory(page, 'data-weekcalendarview--default')
  const select = page.getByRole('combobox', { name: 'Month' })
  const m = await select.evaluate((el) => {
    const probe = document.createElement('i')
    probe.style.color = 'CanvasText'
    document.body.append(probe)
    const chevron = el.parentElement?.querySelector('svg')
    return {
      chevron: chevron ? getComputedStyle(chevron).color : null,
      canvasText: getComputedStyle(probe).color,
    }
  })
  expect(m.chevron).toBe(m.canvasText)
})
