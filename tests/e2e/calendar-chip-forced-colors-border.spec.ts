import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test'
import { chipText, type ChipText } from './chip-text'
import { tabOnto } from './chip-focus-ring'

/*
 * #426: forced colours repaint a chip's background as Canvas, so at rest only its text showed and
 * a narrow chip or a #381 continuation strip with clipped text vanished. The chip root draws a 1px
 * CanvasText edge there, and none in normal colours. The edge is an absolutely placed `::after`
 * over the root's border box, so it takes no layout space: every chip lays out as in normal
 * colours (a real border took 2px from each line box, cutting #345 two-line chips and 15-minute
 * chips' clip). Keyboard focus stays heavier than rest: an overlay chip's own #287 outline does not
 * draw there, so its rest edge is the same 1px as any chip's.
 */

const FOCUS_RING = 'data-calendareventchip--focus-ring'
const NARROW_TITLES = 'data-calendareventchip--narrow-titles'
const CONTINUATION = 'data-weekcalendarview--multi-day-continuation'
const CONTINUATION_MANY = 'data-weekcalendarview--multi-day-continuation-many'
const NARROW_OVERLAP = 'data-weekcalendarview--narrow-overlap'
const LARGE_HOUR_HEIGHT = 'data-weekcalendarview--large-hour-height'
const DENSE_DAY = 'data-weekcalendarview--dense-day'
const NARROW_TRIGGER = '[class*="[container-type:inline-size]"] > button'

const VIEWPORT = { width: 1280, height: 900 } as const
/** Device scale factor for the pixel reads: each CSS px is two image px. */
const SCALE = 2
/** Screenshot margin around the box, CSS px. */
const MARGIN_PX = 3
/** CSS px read outside the box's left edge, and inside it (text starts 2px in at the earliest). */
const OUTSIDE_PX = 3
const INSIDE_PX = 2
/** Share of a column's middle third that must be CanvasText for the column to count. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to CanvasText. */
const CHANNEL_SLACK = 6
/** Sub-pixel slack when comparing layout boxes, px. */
const BOX_SLACK_PX = 0.01

test.use({ timezoneId: 'America/New_York', viewport: VIEWPORT })

function context(
  browser: Browser,
  baseURL: string | undefined,
  forced: boolean,
): Promise<BrowserContext> {
  return browser.newContext({
    baseURL,
    forcedColors: forced ? 'active' : 'none',
    timezoneId: 'America/New_York',
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    reducedMotion: 'reduce',
  })
}

async function openStory(page: Page, story: string): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(09090b)`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

interface Edge {
  /** The root's own border: none, so the edge takes no layout space. */
  readonly rootBorder: string
  readonly content: string
  readonly position: string
  readonly inset: string
  readonly width: string
  readonly style: string
  readonly box: string
}

function edge(root: Locator): Promise<Edge> {
  return root.evaluate((node) => {
    const cs = getComputedStyle(node)
    const after = getComputedStyle(node, '::after')
    const rect = node.getBoundingClientRect()
    return {
      rootBorder: cs.borderTopWidth,
      content: after.content,
      position: after.position,
      inset: [after.top, after.right, after.bottom, after.left].join(' '),
      width: after.borderTopWidth,
      style: after.borderTopStyle,
      box: `${rect.width}x${rect.height}`,
    }
  })
}

const CHIPS: readonly {
  readonly name: string
  readonly story: string
  readonly root: (page: Page) => Locator
  /** The same `::after` draws a 1px edge in normal colours too (the #430 summary's own edge). */
  readonly normalEdge?: true
}[] = [
  {
    name: 'a normal chip',
    story: FOCUS_RING,
    root: (page) => page.getByRole('button', { name: /^Default colour/ }).locator('xpath=..'),
  },
  {
    name: 'a narrow chip',
    story: NARROW_TITLES,
    root: (page) => page.locator(NARROW_TRIGGER).first().locator('xpath=..'),
  },
  {
    name: 'a continuation strip',
    story: CONTINUATION,
    root: (page) => page.getByRole('button', { name: /^Conference/ }).locator('xpath=..'),
  },
  {
    // #430: the summary strip a day of four or more middle days draws, styled as a chip.
    name: 'a continuation summary strip',
    story: CONTINUATION_MANY,
    root: (page) => page.getByRole('button', { name: /^5 events continue/ }).locator('xpath=..'),
    normalEdge: true,
  },
]

for (const { name, story, root, normalEdge } of CHIPS) {
  test(`${name} keeps a 1px CanvasText edge in forced colours, same box as normal colours`, async ({
    browser,
    baseURL,
  }) => {
    const forced = await context(browser, baseURL, true)
    const normal = await context(browser, baseURL, false)
    const forcedPage = await forced.newPage()
    const normalPage = await normal.newPage()
    await openStory(forcedPage, story)
    await openStory(normalPage, story)
    const inForced = await edge(root(forcedPage))
    const inNormal = await edge(root(normalPage))
    expect(inForced.rootBorder).toBe('0px')
    expect(inForced.position).toBe('absolute')
    expect(inForced.inset).toBe('0px 0px 0px 0px')
    expect(inForced.width).toBe('1px')
    expect(inForced.style).toBe('solid')
    if (normalEdge) {
      expect(inNormal.inset).toBe('0px 0px 0px 0px')
      expect(inNormal.width).toBe('1px')
    } else {
      expect(inNormal.content).toBe('none')
    }
    expect(inForced.box).toBe(inNormal.box)
    await forced.close()
    await normal.close()
  })
}

/**
 * How thick the CanvasText line along `root`'s left side is, CSS px: the run of pixel columns,
 * from `OUTSIDE_PX` outside the edge to `INSIDE_PX` inside it, that touches the edge and is
 * CanvasText over the side's middle third. Read off a screenshot, so it is the edge as painted:
 * outline and `::after` together, whichever is on top.
 */
async function edgeThickness(page: Page, root: Locator): Promise<number> {
  const box = (await root.boundingBox())!
  const clipX = Math.floor(box.x) - MARGIN_PX
  const clipY = Math.floor(box.y) - MARGIN_PX
  const shot = await page.screenshot({
    clip: {
      x: clipX,
      y: clipY,
      width: Math.ceil(box.x + box.width) + MARGIN_PX - clipX,
      height: Math.ceil(box.y + box.height) + MARGIN_PX - clipY,
    },
  })
  return page.evaluate(
    async ({ png, left, top, height, outside, inside, share, slack }) => {
      const probe = document.createElement('div')
      probe.style.color = 'CanvasText'
      document.body.appendChild(probe)
      const ink = getComputedStyle(probe).color.match(/\d+/g)!.map(Number)
      probe.remove()
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, img.width, img.height).data
      const scale = window.devicePixelRatio
      const edgeX = Math.round(left * scale)
      const from = Math.ceil((top + height / 3) * scale)
      const to = Math.floor((top + (2 * height) / 3) * scale)
      const inked = (x: number): boolean => {
        let hit = 0
        for (let y = from; y <= to; y++) {
          const i = (y * img.width + x) * 4
          if ([0, 1, 2].every((k) => Math.abs(data[i + k]! - ink[k]!) <= slack)) hit++
        }
        return hit / (to - from + 1) >= share
      }
      // The run touching the edge: from its first column inside (or else just outside), out and in.
      const start = inked(edgeX) ? edgeX : inked(edgeX - 1) ? edgeX - 1 : null
      if (start === null) return 0
      let lo = start
      let hi = start
      while (lo - 1 >= edgeX - outside * scale && inked(lo - 1)) lo--
      while (hi + 1 < edgeX + inside * scale && inked(hi + 1)) hi++
      return (hi - lo + 1) / scale
    },
    {
      png: shot.toString('base64'),
      left: box.x - clipX,
      top: box.y - clipY,
      height: box.height,
      outside: OUTSIDE_PX,
      inside: INSIDE_PX,
      share: LINE_SHARE,
      slack: CHANNEL_SLACK,
    },
  )
}

const FOCUS_CHIPS: readonly {
  readonly name: string
  readonly story: string
  readonly root: (page: Page) => Locator
}[] = [
  {
    name: 'a plain chip',
    story: FOCUS_RING,
    root: (page) => page.getByRole('button', { name: /^Default colour/ }).locator('xpath=..'),
  },
  {
    // "Run" is drawn over "Gym" (#362): the overlay WeekCalendarView gives its own outline.
    name: 'an overlay chip',
    story: NARROW_OVERLAP,
    root: (page) => page.getByRole('button', { name: /^Run/ }).locator('xpath=..'),
  },
  {
    // #430: the summary strip a day of four or more middle days draws, styled as a chip.
    name: 'a continuation summary strip',
    story: CONTINUATION_MANY,
    root: (page) => page.getByRole('button', { name: /^5 events continue/ }).locator('xpath=..'),
  },
]

for (const { name, story, root } of FOCUS_CHIPS) {
  test(`${name}: a 1px edge at rest, a heavier one on keyboard focus, in forced colours`, async ({
    browser,
    baseURL,
  }) => {
    const forced = await context(browser, baseURL, true)
    const page = await forced.newPage()
    await openStory(page, story)
    const chip = root(page)
    const rest = await edgeThickness(page, chip)
    await tabOnto(page, chip.locator(':scope > button'))
    const focused = await edgeThickness(page, chip)
    expect(rest, 'at rest').toBe(1)
    expect(focused, 'focused').toBeGreaterThanOrEqual(rest + 1)
    await forced.close()
  })
}

interface ChipLayout {
  readonly name: string
  readonly clip: readonly number[]
  readonly time: ChipText['time']
  readonly timeOnSecondLine: boolean
}

async function layouts(
  browser: Browser,
  baseURL: string | undefined,
  story: string,
  forced: boolean,
): Promise<ChipLayout[]> {
  const ctx = await context(browser, baseURL, forced)
  const page = await ctx.newPage()
  await openStory(page, story)
  const triggers = page.locator('[data-chip-layer] > div > button')
  const out: ChipLayout[] = []
  for (const trigger of await triggers.all()) {
    const shown = await chipText(trigger)
    const r = (await trigger.boundingBox())!
    out.push({
      name: shown.title,
      clip: [r.x, r.y, r.width, r.height],
      time: shown.time,
      timeOnSecondLine: shown.timeOnSecondLine,
    })
  }
  await ctx.close()
  return out
}

for (const story of [LARGE_HOUR_HEIGHT, DENSE_DAY]) {
  test(`${story}: every chip lays out in forced colours as in normal colours`, async ({
    browser,
    baseURL,
  }) => {
    const inNormal = await layouts(browser, baseURL, story, false)
    const inForced = await layouts(browser, baseURL, story, true)
    expect(inNormal.length).toBeGreaterThan(0)
    expect(inForced.map((c) => c.name)).toEqual(inNormal.map((c) => c.name))
    inNormal.forEach((n, i) => {
      const f = inForced[i]!
      // The clip: a 25px two-line chip keeps both lines (#345), a 15-minute chip its 14px.
      n.clip.forEach((v, k) =>
        expect(Math.abs(f.clip[k]! - v), `${n.name} clip`).toBeLessThan(BOX_SLACK_PX),
      )
      // A line shows whole or not at all, as in normal colours (#287).
      expect(f.time, `${n.name} time`).toBe(n.time)
      expect(f.timeOnSecondLine, `${n.name} time line`).toBe(n.timeOnSecondLine)
    })
  })
}
