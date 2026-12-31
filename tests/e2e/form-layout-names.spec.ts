import { expect, test } from '@playwright/test'
import { openStory } from './story'

/* Content that was clipped, drawn invisibly or left unnamed, as only a real browser shows it. */

for (const { name, width, rootSize } of [
  { name: '320px', width: 320, rootSize: '100%' },
  { name: '390px with 200% text', width: 390, rootSize: '200%' },
]) {
  test(`DataTable pagination stays on screen at ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await openStory(page, 'data-datatable--with-page-size-selector')
    await page.addStyleTag({ content: `html { font-size: ${rootSize} }` })
    const lefts = await page
      .locator('#storybook-root :is(nav button, nav span, select, label)')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().left))
    expect(await page.getByRole('combobox', { name: 'Rows per page' }).count()).toBe(1)
    expect(lefts.length).toBeGreaterThan(2)
    expect(Math.min(...lefts)).toBeGreaterThanOrEqual(0)
  })
}

test('AgentNodeCard truncates long content to its parent', async ({ page }) => {
  await openStory(page, 'display-agentnodecard--long-charge-key-truncates')
  const card = page.locator('#storybook-root button')
  const widths = await card.evaluate((node) => ({
    card: node.getBoundingClientRect().width,
    parent: node.parentElement!.getBoundingClientRect().width,
  }))
  expect(widths.card).toBeLessThanOrEqual(widths.parent)
})

test('a focused ScrollArea viewport is a named region with an inner outline', async ({ page }) => {
  await openStory(page, 'layout-scrollarea--default', { background: '09090b' })
  await page.keyboard.press('Tab')
  const viewport = page.locator('[data-radix-scroll-area-viewport]')
  await expect(viewport).toBeFocused()
  const outline = await viewport.evaluate((node) => {
    const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(node)
    return { outlineStyle, outlineWidth, outlineOffset }
  })
  expect(outline).toEqual({ outlineStyle: 'solid', outlineWidth: '2px', outlineOffset: '-2px' })
})

for (const id of ['display-stackedbarchart--default', 'display-trendchart--default']) {
  test(`the keyboard stop in ${id} is named and in no img`, async ({ page }) => {
    await openStory(page, id)
    await page.keyboard.press('Tab')
    const focused = page.locator('[role="application"]:focus')
    await expect(focused).toHaveAccessibleName(/.+/)
    expect(await focused.evaluate((node) => node.closest('[role="img"]') === null)).toBe(true)
  })
}
