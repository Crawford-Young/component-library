import { expect, test, type Page } from '@playwright/test'

/*
 * #423: three multi-day events whose middle days meet on Tue 5 May, in the 7-day view at 500px
 * (day columns about 60px, where three 12px strip floors pass the lane's half-column cap). The
 * strips each have an area of their own, which no other strip or event draws over, and a press
 * there reaches that strip's own button. Before the fix they split the left quarter and the chip's
 * 8px padding floor drew each over the last, so only the top strip took presses. At a 390px phone
 * the column draws one summary strip instead (#441, week-calendar-continuation-phone.spec.ts).
 */

const STORY = 'data-weekcalendarview--multi-day-continuation-narrow'
const STRIP_TITLES = ['Conference', 'Retreat', 'Road trip'] as const
/** The x step (px) of the hit sweep across a strip. */
const SWEEP_STEP_PX = 0.25
/** The least width (px) of a strip's own area that a press reaches its button through. */
const MIN_HIT_PX = 3
/**
 * The column widths (px) this case needs: under three 12px floors over the half-column cap, and
 * at least twice the 26px summary floor, below which a phone column summarizes them (#441).
 */
const SPLIT_AT_CAP_PX = { min: 52, max: 72 } as const

test.use({ timezoneId: 'America/New_York', viewport: { width: 500, height: 844 } })

async function openStory(page: Page): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(09090b)`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

interface StripHits {
  readonly title: string
  /** The chip's left and its own area's right (the next strip's left, else its own right). */
  readonly ownLeft: number
  readonly ownRight: number
  /** Px of the own area, swept at `SWEEP_STEP_PX`, where a press reaches this strip's button. */
  readonly hitPx: number
  /** Whether a press at the middle of its own area reaches this strip's button. */
  readonly midHit: boolean
  /** The row swept. */
  readonly y: number
  readonly columnWidth: number
}

/** The Tuesday column's strips, left to right, each swept for presses that reach it. */
function sweepStrips(page: Page): Promise<StripHits[]> {
  return page.evaluate(
    ([titles, step]) => {
      const columns = [
        ...new Set(
          [...document.querySelectorAll('[data-drag-cell]')].map((cell) => cell.parentElement!),
        ),
      ]
      const strips = (column: Element): HTMLButtonElement[] =>
        [...column.querySelectorAll<HTMLButtonElement>('[data-chip-layer] button')].filter(
          (b) =>
            titles.some((t) => b.textContent!.startsWith(t)) &&
            b.textContent!.includes('continues all day'),
        )
      const column = columns.find((c) => strips(c).length === titles.length)!
      const buttons = strips(column).sort(
        (a, b) =>
          a.parentElement!.getBoundingClientRect().left -
          b.parentElement!.getBoundingClientRect().left,
      )
      const boxes = buttons.map((b) => b.parentElement!.getBoundingClientRect())
      // A row in the visible middle of the strips, under the sticky header.
      const y = (Math.max(boxes[0]!.top, 0) + Math.min(boxes[0]!.bottom, window.innerHeight)) / 2
      const reaches = (button: HTMLButtonElement, x: number): boolean =>
        document.elementFromPoint(x, y)?.closest('button') === button
      return buttons.map((button, i) => {
        const ownLeft = boxes[i]!.left
        const ownRight = i + 1 < boxes.length ? boxes[i + 1]!.left : boxes[i]!.right
        let hits = 0
        for (let x = ownLeft; x < ownRight; x += step) if (reaches(button, x)) hits += 1
        return {
          title: titles.find((t) => button.textContent!.startsWith(t))!,
          ownLeft,
          ownRight,
          hitPx: hits * step,
          midHit: reaches(button, (ownLeft + ownRight) / 2),
          y,
          columnWidth: column.getBoundingClientRect().width,
        }
      })
    },
    [STRIP_TITLES, SWEEP_STEP_PX] as const,
  )
}

test('each of three strips in a 60px column takes presses in its own area', async ({ page }) => {
  await openStory(page)
  const hits = await sweepStrips(page)
  expect(hits.map((h) => h.title).sort()).toEqual([...STRIP_TITLES].sort())
  const { columnWidth } = hits[0]!
  expect(columnWidth).toBeGreaterThanOrEqual(SPLIT_AT_CAP_PX.min)
  expect(columnWidth).toBeLessThan(SPLIT_AT_CAP_PX.max)
  for (const h of hits) {
    expect(h.midHit, `${h.title}: a press mid own area reaches it (${JSON.stringify(h)})`).toBe(
      true,
    )
    expect(h.hitPx, `${h.title}: px reaching it (${JSON.stringify(h)})`).toBeGreaterThanOrEqual(
      MIN_HIT_PX,
    )
  }
})

test('a press in each strip opens that strip', async ({ page }) => {
  await openStory(page)
  for (const h of await sweepStrips(page)) {
    await page.mouse.click((h.ownLeft + h.ownRight) / 2, h.y)
    await expect(page.getByRole('dialog', { name: h.title })).toContainText('Continues all day')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: h.title })).toBeHidden()
    // The close ends with focus back on this strip, handed back on a timer after the dialog
    // unmounts (#440, #452). A press before it lands keeps the next strip's dialog: the hand-back
    // skips once focus has moved on (#463), where it used to land outside and dismiss it.
    await expect(page.locator('[data-chip-layer] button:focus')).toContainText(h.title)
  }
})
