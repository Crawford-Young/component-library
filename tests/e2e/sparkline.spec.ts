import { expect, test, type Locator } from '@playwright/test'
import { openStory } from './story'

// The stretching and the room for round caps at the edges only exist in a browser.
const STORY = 'display-sparkline--shapes'
/** Half a dot's width (px): how far a mark at the edge of the view box reaches past it. */
const DOT_RADIUS = 2

/** The geometry box, without the stroke that Playwright's `boundingBox` adds. */
const geometry = (target: Locator): Promise<DOMRect> =>
  target.evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect)

test('Sparkline stretches to its box and keeps room for the marks at its edges', async ({
  page,
}) => {
  await openStory(page, STORY)
  const svg = page.getByRole('img', { name: 'Gap, not zero, stretched' })
  const box = await geometry(svg)
  const line = await geometry(svg.locator('[data-sparkline="line"]'))

  expect(box.width).toBeGreaterThan(box.height * 4)
  expect(line.x - box.x).toBeCloseTo(DOT_RADIUS, 0)
  expect(line.y - box.y).toBeCloseTo(DOT_RADIUS, 0)
  expect(box.x + box.width - (line.x + line.width)).toBeCloseTo(DOT_RADIUS, 0)
  expect(box.y + box.height - (line.y + line.height)).toBeCloseTo(DOT_RADIUS, 0)
})

test('Sparkline paints the whole of a dot on the edge of the view box', async ({ page }) => {
  await openStory(page, STORY)
  const svg = page.getByRole('img', { name: 'Lone values at both ends', exact: true })
  const dot = await geometry(svg.locator('[data-sparkline="point"]').first())
  // The first value is the lowest and leftmost, so its dot is centred on the view box's corner and
  // its left half lies in the svg's padding.
  const shot = await page.screenshot({
    clip: { x: dot.x - DOT_RADIUS, y: dot.y - DOT_RADIUS, width: DOT_RADIUS, height: 4 },
  })
  const colours = await page.evaluate(async (png) => {
    const image = new Image()
    image.src = `data:image/png;base64,${png}`
    await image.decode()
    const ctx = document.createElement('canvas').getContext('2d')!
    ctx.drawImage(image, 0, 0)
    const { data } = ctx.getImageData(0, 0, image.width, image.height)
    return new Set(
      Array.from({ length: data.length / 4 }, (_, i) => data.slice(i * 4, i * 4 + 3).join()),
    ).size
  }, shot.toString('base64'))

  expect(colours).toBeGreaterThan(1)
})
