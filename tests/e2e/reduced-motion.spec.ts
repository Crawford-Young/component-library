import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

// #210: overlays (and disclosures) must not animate when the viewer asks for reduced motion.
// Their open/close keyframes used to win over `motion-reduce:animate-none` on specificity (a
// data-attribute variant outranks a bare class), so they ran anyway; now the animations are
// `motion-safe:`. The config already sets reducedMotion: 'reduce'; it is set again here so the
// spec says so.
test.use({ contextOptions: { reducedMotion: 'reduce' } })

interface Overlay {
  readonly name: string
  readonly id: string
  /** Selector for the overlay's content once open (portaled outside #storybook-root). */
  readonly content: string
  readonly open: (page: Page) => Promise<void>
  readonly close: (page: Page) => Promise<void>
}

const clickFirstButton = (page: Page): Promise<void> =>
  page.locator('#storybook-root button').first().click()
const pressEscape = (page: Page): Promise<void> => page.keyboard.press('Escape')
const openAtPhoneWidth = async (page: Page): Promise<void> => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Open menu' }).click()
}
const moveAway = (page: Page): Promise<void> => page.mouse.move(0, 0)

const overlays: readonly Overlay[] = [
  {
    name: 'Popover',
    id: 'overlays-popover--default',
    content: '[role="dialog"]',
    open: clickFirstButton,
    close: pressEscape,
  },
  {
    name: 'Dialog',
    id: 'overlays-dialog--default',
    content: '[role="dialog"]',
    open: clickFirstButton,
    close: pressEscape,
  },
  {
    name: 'AlertDialog',
    id: 'overlays-alertdialog--default',
    content: '[role="alertdialog"]',
    open: clickFirstButton,
    close: pressEscape,
  },
  {
    name: 'Sheet',
    id: 'overlays-sheet--default',
    content: '[role="dialog"]',
    open: clickFirstButton,
    close: pressEscape,
  },
  // The menu exists below md only.
  {
    name: 'MobileNav',
    id: 'navigation-mobilenav--default',
    content: '[role="dialog"]',
    open: openAtPhoneWidth,
    close: pressEscape,
  },
  {
    name: 'DropdownMenu',
    id: 'menus-dropdownmenu--default',
    content: '[role="menu"]',
    open: clickFirstButton,
    close: pressEscape,
  },
  {
    name: 'ContextMenu',
    id: 'menus-contextmenu--default',
    content: '[role="menu"]',
    open: (page) => page.locator('#storybook-root [data-state]').first().click({ button: 'right' }),
    close: pressEscape,
  },
  {
    name: 'Select',
    id: 'inputs-select--default',
    content: '[role="listbox"]',
    open: (page) => page.locator('#storybook-root [role="combobox"]').first().click(),
    close: pressEscape,
  },
  {
    name: 'HoverCard',
    id: 'overlays-hovercard--default',
    content: '[data-radix-popper-content-wrapper] > [data-state]',
    open: (page) => page.locator('#storybook-root a').first().hover(),
    close: moveAway,
  },
  {
    name: 'Tooltip',
    id: 'overlays-tooltip--default',
    content: '[role="tooltip"]',
    open: (page) => page.locator('#storybook-root button').first().hover(),
    close: pressEscape,
  },
  // Not overlays, but the same specificity bug: their height keyframes beat
  // motion-reduce:animate-none (found reviewing #210).
  {
    name: 'Accordion',
    id: 'disclosure-accordion--default',
    content: '#storybook-root [role="region"][data-state="open"]',
    open: clickFirstButton,
    close: clickFirstButton,
  },
  {
    name: 'Collapsible',
    id: 'disclosure-collapsible--default',
    content: '#storybook-root div[data-state="open"][id]',
    open: clickFirstButton,
    close: clickFirstButton,
  },
  {
    name: 'NavigationMenu',
    id: 'navigation-navigationmenu--default',
    content: 'div[id*="-content-"]',
    open: (page) => page.getByRole('button', { name: 'Getting started' }).click(),
    close: pressEscape,
  },
]

/** CSS keyframe animations (not transitions) running anywhere in the document. */
const runningAnimations = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a instanceof CSSAnimation && a.playState === 'running')
      .map(
        (a) =>
          `${(a as CSSAnimation).animationName} on ${(a.effect as KeyframeEffect).target?.tagName}`,
      ),
  )

for (const overlay of overlays) {
  test(`${overlay.name} opens and closes without animating under reduced motion`, async ({
    page,
  }) => {
    await openStory(page, overlay.id)
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    )

    await overlay.open(page)
    await expect(page.locator(overlay.content).first()).toBeVisible()
    expect(await runningAnimations(page)).toEqual([])

    await overlay.close(page)
    expect(await runningAnimations(page)).toEqual([])
    await expect(page.locator(overlay.content).first()).toBeHidden()
  })
}

for (const variant of ['checked', 'indeterminate'] as const) {
  test(`Checkbox (${variant}) renders mark immediately with stroke-dashoffset 0px under reduced motion`, async ({
    page,
  }) => {
    await openStory(page, `inputs-checkbox--${variant}`)
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    )

    const visibleSvgOffsets = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#storybook-root svg'))
        .filter((svg) => getComputedStyle(svg).display !== 'none')
        .map((svg) => getComputedStyle(svg).strokeDashoffset),
    )
    expect(visibleSvgOffsets).toEqual(['0px'])
    expect(await runningAnimations(page)).toEqual([])
  })
}

// #649: hover and state transitions of the shell components. Read from computed style, because a
// `motion-reduce:` class can be present and still lose the cascade.
const transitionStories: readonly (readonly [string, string])[] = [
  ['Sidebar and SidebarItem', 'layout-sidebar--with-active-item'],
  ['Sidebar, collapsed', 'layout-sidebar--default'],
  ['SidebarBrand', 'layout-sidebarbrand--default'],
  ['Select', 'inputs-select--default'],
  ['Tabs', 'navigation-tabs--default'],
  ['Progress', 'feedback-progress--default'],
  ['HeroCard', 'display-herocard--plan-your-week'],
  ['EmptyState', 'layout-pageutilities--empty'],
]

/** Elements of the story that would tween a property change, as `tag.class` labels. */
const transitioning = (page: Page): Promise<string[]> =>
  page.locator('#storybook-root').evaluate((root) =>
    Array.from(root.querySelectorAll('*'))
      .filter((el) => {
        const style = getComputedStyle(el)
        return (
          style.transitionProperty !== 'none' &&
          style.transitionDuration.split(',').some((d) => Number.parseFloat(d) > 0)
        )
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`),
  )

for (const [name, id] of transitionStories) {
  test(`${name} has no transitions under reduced motion`, async ({ page }) => {
    await openStory(page, id)
    expect(await transitioning(page)).toEqual([])
  })
}

test('BrandSplash: the possessive sits between the halves, not on one', async ({ page }) => {
  // The splash is gone a second after it mounts, so measure on the first frame it exists.
  await page.addInitScript(() => {
    const seen = new MutationObserver(() => {
      const mark = document.querySelector('[data-possessive]')
      const right = document.querySelector('[data-wordmark] > span:last-child')
      if (!mark || !right) return
      seen.disconnect()
      Object.assign(window, {
        splashGap: right.getBoundingClientRect().left - mark.getBoundingClientRect().right,
      })
    })
    seen.observe(document, { childList: true, subtree: true })
  })
  await openStory(page, 'feedback-brandsplash--default')
  const gap = await page.evaluate(() => (window as unknown as { splashGap: number }).splashGap)
  expect(gap).toBeGreaterThanOrEqual(0)
})

test('BrandSplash: server markup has the gap before hydration', async ({ page }) => {
  // The server never knows the preference, so its markup is the first frame without one.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const seen = new MutationObserver(() => {
      const splash = document.querySelector('[data-wordmark]')?.parentElement
      if (!splash) return
      seen.disconnect()
      Object.assign(window, { splashMarkup: splash.outerHTML })
    })
    seen.observe(document, { childList: true, subtree: true })
  })
  await openStory(page, 'feedback-brandsplash--default')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const shown = await page.evaluate(() => {
    const host = document.createElement('div')
    host.innerHTML = (window as unknown as { splashMarkup: string }).splashMarkup
    document.body.append(host)
    const mark = host.querySelector('[data-possessive]')!
    const right = host.querySelector('[data-wordmark] > span:last-child')!
    return {
      inlineOpacity: (mark as HTMLElement).style.opacity,
      opacity: getComputedStyle(mark).opacity,
      gap: right.getBoundingClientRect().left - mark.getBoundingClientRect().right,
    }
  })
  expect(shown).toMatchObject({ inlineOpacity: '0', opacity: '1' })
  expect(shown.gap).toBeGreaterThanOrEqual(0)
})

test.describe('with no reduced-motion preference', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  for (const [name, id] of transitionStories) {
    test(`${name} still transitions`, async ({ page }) => {
      await openStory(page, id)
      expect(await transitioning(page)).not.toEqual([])
    })
  }

  test('Popover still plays its open animation', async ({ page }) => {
    await openStory(page, 'overlays-popover--default')
    await clickFirstButton(page)
    await expect(page.locator('[role="dialog"]')).toBeVisible()
    await expect
      .poll(() => runningAnimations(page))
      .toContainEqual(expect.stringMatching(/^enter /))
  })

  // #235: the `motion-safe:` scoping must not have switched the height animations off for
  // everyone; both disclosures still animate their height on open with no preference set.
  for (const { name, id, keyframes } of [
    { name: 'Accordion', id: 'disclosure-accordion--default', keyframes: 'accordion-down' },
    { name: 'Collapsible', id: 'disclosure-collapsible--default', keyframes: 'collapsible-down' },
  ]) {
    test(`${name} still animates its height open`, async ({ page }) => {
      await openStory(page, id)
      await clickFirstButton(page)
      await expect
        .poll(() => runningAnimations(page))
        .toContainEqual(expect.stringMatching(new RegExp(`^${keyframes} `)))
    })
  }
})
