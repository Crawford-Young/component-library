import { test, expect, type Locator, type Page } from '@playwright/test'

/*
 * #191: LiveFeed's follow / scroll-up / Back-to-live behaviour depends on real layout and
 * scrolling, which happy-dom never does (every scroll metric is 0 there), so it is checked
 * here against the real stories. Gap = distance from the end of the log in px.
 */

interface Metrics {
  readonly scrollTop: number
  readonly scrollHeight: number
  readonly clientHeight: number
  readonly gap: number
  readonly items: number
}

function metrics(log: Locator): Promise<Metrics> {
  return log.evaluate((el) => ({
    scrollTop: el.scrollTop,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    gap: el.scrollHeight - el.scrollTop - el.clientHeight,
    items: el.querySelectorAll('li').length,
  }))
}

async function openStory(page: Page, id: string, theme: 'dark' | 'light' = 'dark') {
  const hex = theme === 'dark' ? '09090b' : 'ffffff'
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

async function scrollUpWithWheel(page: Page, log: Locator): Promise<void> {
  const box = (await log.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.wheel(0, -400)
}

/** Waits until the log holds more items than `than`, i.e. the stream appended. */
async function waitForAppend(log: Locator, than: number): Promise<void> {
  await expect
    .poll(async () => (await metrics(log)).items, { timeout: 10_000 })
    .toBeGreaterThan(than)
}

for (const motion of ['reduce', 'no-preference'] as const) {
  test.describe(`LiveFeed Streaming (prefers-reduced-motion: ${motion})`, () => {
    test.use({ contextOptions: { reducedMotion: motion } })

    test('follows, stops on scroll-up, and Back to live resumes', async ({ page }) => {
      await openStory(page, 'display-livefeed--streaming')
      const log = page.getByRole('log', { name: 'Chat' })
      const pill = page.getByRole('button', { name: 'Back to live' })

      // Follows: after new messages arrive the log sits at its end.
      const start = await metrics(log)
      expect(start.scrollHeight).toBeGreaterThan(start.clientHeight)
      await waitForAppend(log, start.items)
      await expect.poll(async () => (await metrics(log)).gap).toBeLessThanOrEqual(1)
      await expect(pill).toBeHidden()

      // Scroll up: following stops, the pill shows, and new messages don't move the view.
      await scrollUpWithWheel(page, log)
      await expect(pill).toBeVisible()
      await expect(page.locator('[data-slot="live-feed"]')).toHaveAttribute(
        'data-following',
        'false',
      )
      const reading = await metrics(log)
      expect(reading.gap).toBeGreaterThan(100)
      await waitForAppend(log, reading.items)
      const after = await metrics(log)
      expect(Math.abs(after.scrollTop - reading.scrollTop)).toBeLessThanOrEqual(1)
      expect(after.gap).toBeGreaterThan(reading.gap)

      // Back to live: returns to the end, hides the pill, focuses the log, follows again.
      await pill.click()
      await expect(pill).toBeHidden()
      await expect(log).toBeFocused()
      await expect.poll(async () => (await metrics(log)).gap).toBeLessThanOrEqual(1)
      const resumed = await metrics(log)
      await waitForAppend(log, resumed.items)
      await expect.poll(async () => (await metrics(log)).gap).toBeLessThanOrEqual(1)
      await expect(pill).toBeHidden()
    })
  })
}

test('LiveFeed scrolling back down to the end by hand resumes following', async ({ page }) => {
  await openStory(page, 'display-livefeed--default')
  const log = page.getByRole('log', { name: 'Chat' })
  const pill = page.getByRole('button', { name: 'Back to live' })
  await expect.poll(async () => (await metrics(log)).gap).toBeLessThanOrEqual(1)
  await scrollUpWithWheel(page, log)
  await expect(pill).toBeVisible()
  await page.mouse.wheel(0, 5000)
  await expect(pill).toBeHidden()
  expect((await metrics(log)).gap).toBeLessThanOrEqual(1)
})

test.describe('LiveFeed scroll-up is never dropped', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  // A smooth follow scroll swallowed a wheel scroll-up that landed mid-animation (3 of 12 live
  // runs), so following is instant. Scroll up at staggered phases of the 700ms stream.
  test('every wheel scroll-up stops following', async ({ page }) => {
    await openStory(page, 'display-livefeed--streaming')
    const log = page.getByRole('log', { name: 'Chat' })
    const pill = page.getByRole('button', { name: 'Back to live' })
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(90 * i)
      await scrollUpWithWheel(page, log)
      await expect(pill).toBeVisible({ timeout: 1_000 })
      await pill.click()
      await expect(pill).toBeHidden()
      await expect.poll(async () => (await metrics(log)).gap).toBeLessThanOrEqual(1)
    }
  })
})

test('LiveFeed ShortContent never shows the pill: nothing scrolls', async ({ page }) => {
  await openStory(page, 'display-livefeed--short-content')
  const log = page.getByRole('log', { name: 'Chat' })
  const m = await metrics(log)
  expect(m.scrollHeight).toBe(m.clientHeight)
  await scrollUpWithWheel(page, log)
  await expect(page.getByRole('button', { name: 'Back to live' })).toBeHidden()
})

// Ticking ages inside the log were re-announced every second ("49/50/51 seconds ago"). Watch
// every change a screen reader could see in the Events panel across a new event and several
// ticks: the only one allowed is the new row being added.
test('FeedEventRow ages in a LiveFeed are never re-announced', async ({ page }) => {
  await openStory(page, 'display-feedeventrow--events-panel')
  const log = page.getByRole('log', { name: 'Events' })
  await expect(log.locator('time [aria-hidden="true"]').first()).not.toBeEmpty()
  const before = await log.locator('li').count()
  await log.evaluate((el) => {
    const exposed = (node: Node) => {
      const element = node instanceof Element ? node : node.parentElement
      return !element?.closest('[aria-hidden="true"]')
    }
    const changes: string[] = []
    ;(window as unknown as { changes: string[] }).changes = changes
    new MutationObserver((records) => {
      for (const r of records) {
        if (!exposed(r.target)) continue
        if (r.type === 'characterData') changes.push(`text: ${r.target.textContent ?? ''}`)
        r.addedNodes.forEach((n) => changes.push(`added: ${n.nodeName}`))
        r.removedNodes.forEach((n) => changes.push(`removed: ${n.nodeName}`))
      }
    }).observe(el, { subtree: true, childList: true, characterData: true })
  })
  await expect.poll(() => log.locator('li').count(), { timeout: 10_000 }).toBeGreaterThan(before)
  await page.waitForTimeout(2_000) // two more age ticks
  const changes = await page.evaluate(() => (window as unknown as { changes: string[] }).changes)
  expect(changes.length).toBeGreaterThan(0)
  expect(changes.every((c) => c === 'added: LI')).toBe(true)
})

// Escaping sr-only (TESTING-TRAPS): an absolutely positioned sr-only node inside a scroller
// with no positioned ancestor lays out deep in the content and grows a page scrollbar.
const pageStories = [
  'display-livefeed--default',
  'display-livefeed--streaming',
  'display-livefeed--touch',
  'display-livefeed--short-content',
  'display-feedeventrow--default',
  'display-feedeventrow--touch',
  'display-feedeventrow--interactive',
  'display-feedeventrow--events-panel',
]

for (const id of pageStories) {
  test(`${id} grows no page scrollbar`, async ({ page }) => {
    await openStory(page, id)
    await expect(page.locator('time').or(page.getByRole('log')).first()).toBeVisible()
    const { scrollHeight, innerHeight } = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }))
    expect(scrollHeight).toBe(innerHeight)
  })
}
