import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * MobileNav's focus, scroll lock, breakpoint and safe areas: real layout and focus, which
 * happy-dom doesn't have. The story's header is not sticky, so a focus return that scrolls would
 * show.
 */

const DEFAULT = 'navigation-mobilenav--default'
const OPEN = 'navigation-mobilenav--open'
const BRAND = 'navigation-mobilenav--brand-and-actions'
const STAYING = 'navigation-mobilenav--staying-items'
const LONG_LIST = 'navigation-mobilenav--long-list'
const PHONE = { width: 390, height: 844 }
/** Exactly Tailwind's `md`: the first width without the menu. */
const DESKTOP = { width: 768, height: 844 }
const MIN_TARGET = 44

const trigger = (page: Page): Locator => page.locator('button[aria-haspopup="dialog"]')
const menu = (page: Page): Locator => page.getByRole('dialog', { name: 'Acme' })
const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

async function expectTarget(target: Locator): Promise<void> {
  const box = (await target.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(MIN_TARGET)
  expect(box.height).toBeGreaterThanOrEqual(MIN_TARGET)
}

type ClickOptions = NonNullable<Parameters<Locator['click']>[0]>

/** Waits until the menu, its exit animation and its scroll lock are gone. */
async function expectGone(page: Page): Promise<void> {
  await expect(page.locator('[role="dialog"]')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveAttribute('data-scroll-locked')
}

async function openMenu(page: Page, story: string): Promise<void> {
  await openStory(page, story)
  await trigger(page).click()
  await expect(menu(page)).toBeVisible()
}

test.use({ viewport: PHONE })

test('the keyboard opens it, stays inside it, and Escape hands focus back', async ({ page }) => {
  await openStory(page, DEFAULT)
  await expect(trigger(page)).toHaveAccessibleName('Open menu')
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false')
  await expectTarget(trigger(page))

  await page.keyboard.press('Tab')
  await expect(trigger(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeVisible()
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'true')

  const close = menu(page).getByRole('button', { name: 'Close menu' })
  await expect(close).toBeFocused()
  await expectTarget(close)
  const links = menu(page).getByRole('link')
  await expect(links).toHaveCount(5)
  for (const link of await links.all()) {
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    await expectTarget(link)
  }
  await page.keyboard.press('Tab')
  await expect(close, 'Tab wraps').toBeFocused()

  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden()
  await expect(trigger(page)).toBeFocused()
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false')
})

test('marks the current page only', async ({ page }) => {
  await openStory(page, OPEN)
  await expect(menu(page).locator('[aria-current]')).toHaveCount(1)
  await expect(menu(page).getByRole('link', { name: 'Home' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('Back closes the menu', async ({ page }) => {
  await openStory(page, DEFAULT)
  await page.evaluate(() => {
    history.pushState(null, '', '#pushed')
  })
  await trigger(page).click()
  await expect(menu(page)).toBeVisible()
  await page.evaluate(() => {
    history.back()
  })
  await expect(menu(page)).toBeHidden()
  await expect(trigger(page)).toBeFocused()
})

test('a long list scrolls to its last link and the page behind does not move', async ({ page }) => {
  await openStory(page, LONG_LIST)
  const last = menu(page).getByRole('link', { name: 'Section 24' })
  await expect(last).not.toBeInViewport()
  await menu(page).getByRole('navigation').hover()
  await page.mouse.wheel(0, 5000)
  await expect(last).toBeInViewport({ ratio: 1 })
  // Past the end of the list, the scroll must not carry on into the page.
  await page.mouse.wheel(0, 5000)
  await expect(menu(page).getByRole('button', { name: 'Close menu' })).toBeInViewport({ ratio: 1 })
  expect(await scrollY(page)).toBe(0)
})

test('growing past the breakpoint closes it and frees the page', async ({ page }) => {
  await openStory(page, OPEN)
  await expect(menu(page)).toBeVisible()
  await page.setViewportSize(DESKTOP)
  await expect(page.locator('[role="dialog"]')).toHaveCount(0)
  await expect(trigger(page)).toBeHidden()

  // Reachable by assistive tech, the mouse and the wheel again.
  const desktopLink = page.getByRole('navigation', { name: 'Main' }).getByRole('link').last()
  await page.mouse.move(DESKTOP.width / 2, DESKTOP.height / 2)
  await page.mouse.wheel(0, 300)
  await expect.poll(() => scrollY(page)).toBeGreaterThan(0)
  await desktopLink.click()
  await expect(page).toHaveURL(/#about$/)

  await page.setViewportSize(PHONE)
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('[role="dialog"]')).toHaveCount(0)
})

test('keeps its controls clear of the safe areas', async ({ page }) => {
  await openStory(page, LONG_LIST)
  const insets = { top: 47, right: 20, bottom: 34, left: 20 }
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets })
  const close = menu(page).getByRole('button', { name: 'Close menu' })
  await expect.poll(async () => (await close.boundingBox())!.y).toBeGreaterThanOrEqual(insets.top)
  const closeBox = (await close.boundingBox())!
  expect(closeBox.x + closeBox.width).toBeLessThanOrEqual(PHONE.width - insets.right)

  const last = menu(page).getByRole('link', { name: 'Section 24' })
  await menu(page)
    .getByRole('navigation')
    .evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
  const lastBox = (await last.boundingBox())!
  expect(lastBox.x).toBeGreaterThanOrEqual(insets.left)
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(PHONE.height - insets.bottom)
})

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test.describe(`closing, prefers-reduced-motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } })

    test('Escape and the close button hand focus back to the trigger', async ({ page }) => {
      await openMenu(page, DEFAULT)
      await page.keyboard.press('Escape')
      await expectGone(page)
      await expect(trigger(page)).toBeFocused()

      await trigger(page).click()
      await menu(page).getByRole('button', { name: 'Close menu' }).click()
      await expectGone(page)
      await expect(trigger(page)).toBeFocused()
    })

    test('an in-page link keeps the page there, and Tab goes on from it', async ({ page }) => {
      await openMenu(page, DEFAULT)
      // The story's text has no links of its own.
      await page.locator('#writing').evaluate((section) => {
        const link = document.createElement('a')
        link.href = '#home'
        link.textContent = 'In the section'
        section.append(link)
      })
      await menu(page).getByRole('link', { name: 'Writing' }).click()
      await expectGone(page)
      await expect(page).toHaveURL(/#writing$/)
      await expect(page.locator('#writing')).toBeInViewport()
      await expect(trigger(page)).not.toBeFocused()
      await expect(trigger(page)).not.toBeInViewport()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('link', { name: 'In the section' })).toBeFocused()
    })

    test('an in-page link the router handles does the same', async ({ page }) => {
      await openMenu(page, BRAND)
      await menu(page).getByRole('link', { name: 'Contact' }).click()
      await expectGone(page)
      await expect(page).toHaveURL(/#contact$/)
      await expect(trigger(page)).not.toBeInViewport()
      await expect(trigger(page)).not.toBeFocused()
      await expect(page.locator('#contact')).not.toHaveAttribute('tabindex')
      await page.keyboard.press('Tab')
      await expect(page.getByRole('link', { name: 'hello@example.com' })).toBeFocused()
    })

    test('a route change keeps the focus the app moved to the new heading', async ({ page }) => {
      await openMenu(page, BRAND)
      await menu(page).getByRole('link', { name: 'Projects' }).click()
      await expectGone(page)
      const heading = page.getByRole('heading', { level: 1, name: 'Projects' })
      await expect(heading).toBeFocused()
      // Radix hands focus over in a timer after the menu is gone.
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)))
      await expect(heading).toBeFocused()
    })

    test('the brand link closes the menu, on the page it links to as well', async ({ page }) => {
      await openMenu(page, BRAND)
      await menu(page).getByRole('link', { name: 'Acme' }).click()
      await expectGone(page)
      await expect(page).toHaveURL(/#home$/)
      await expect(trigger(page)).not.toBeFocused()
    })

    // A followed link, then a button, each chosen by keyboard as the finding was.
    for (const name of ['Docs (new tab)', 'Email us', 'Sign out']) {
      test(`"${name}" leaves the reader here, so focus returns to the trigger`, async ({
        page,
      }) => {
        await openMenu(page, STAYING)
        // After the menu, so that Tab from the end of the page is not Tab from its top.
        await page.evaluate(() => {
          const tail = document.createElement('button')
          tail.textContent = 'End of page'
          document.body.append(tail)
        })
        const item = menu(page).getByText(name, { exact: true })
        const opened = name.startsWith('Docs') ? page.context().waitForEvent('page') : null
        await item.focus()
        await page.keyboard.press('Enter')
        await (await opened)?.close()
        await expectGone(page)
        await expect(trigger(page)).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(page.getByRole('link', { name: 'Help' })).toBeFocused()
      })
    }

    test('a button that opens a dialog leaves focus in the dialog', async ({ page }) => {
      await openMenu(page, STAYING)
      await menu(page).getByRole('button', { name: 'Search' }).click()
      const field = page.getByRole('textbox', { name: 'Search terms' })
      await expect(field).toBeFocused()
      await expect(menu(page)).toHaveCount(0)
      // Radix hands focus over in a timer after the menu is gone.
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)))
      await expect(field).toBeFocused()
    })

    test('a double click on a button runs its handler once', async ({ page }) => {
      await openMenu(page, STAYING)
      const item = menu(page).getByRole('button', { name: 'Sign out' })
      // The whole row, not only its label.
      expect((await item.boundingBox())!.width).toBeGreaterThan(PHONE.width - 2 * MIN_TARGET)
      await item.dblclick()
      await expectGone(page)
      await expect(page.getByText('Signed out')).toBeVisible()
    })

    test('a click that opens the link elsewhere leaves the menu open', async ({ page }) => {
      await openMenu(page, BRAND)
      const elsewhere: readonly ClickOptions[] = [
        { modifiers: ['Control'] },
        { modifiers: ['Shift'] },
        { button: 'middle' },
      ]
      for (const name of ['Acme', 'Projects']) {
        for (const options of elsewhere) {
          const opened = page.context().waitForEvent('page')
          await menu(page).getByRole('link', { name }).click(options)
          await (await opened).close()
          await expect(menu(page)).toHaveAttribute('data-state', 'open')
        }
      }
    })

    // `md:hidden` then stops the exit animation before its first frame. The story runs in a frame,
    // so the close and the resize fall in one task: a real window resize is too late to hit it.
    test('crossing the breakpoint right after closing removes the menu', async ({ page }) => {
      await page.setViewportSize({ width: DESKTOP.width * 2, height: DESKTOP.height })
      await openStory(page, DEFAULT)
      await page.evaluate(
        ({ story, width }) => {
          const frame = document.createElement('iframe')
          frame.src = `/iframe.html?id=${story}&viewMode=story`
          frame.style.cssText = `position:fixed;inset:0;z-index:99;height:100%;width:${String(width)}px`
          document.body.append(frame)
        },
        { story: DEFAULT, width: PHONE.width },
      )
      const frame = page.frameLocator('iframe')
      await frame.locator('button[aria-haspopup="dialog"]').click()
      const dialog = frame.locator('[role="dialog"]')
      await expect(dialog).toBeVisible()
      await dialog.evaluate((el) =>
        Promise.all(el.getAnimations().map((animation) => animation.finished)),
      )
      const state = await page.locator('iframe').evaluate(async (el, width) => {
        const inner = (el as HTMLIFrameElement).contentDocument!
        inner.querySelector<HTMLElement>('[role="dialog"] button')!.click()
        // React renders a click in a microtask.
        await Promise.resolve()
        const closing = inner.querySelector<HTMLElement>('[role="dialog"]')?.dataset['state']
        ;(el as HTMLIFrameElement).style.width = `${String(width)}px`
        return closing
      }, DESKTOP.width)
      // Reduced motion has no exit animation to wait for, so the menu is gone by then.
      expect(state).toBe(reducedMotion === 'reduce' ? undefined : 'closed')
      await expect(dialog).toHaveCount(0)
      await expect(frame.locator('body')).not.toHaveAttribute('data-scroll-locked')
    })
  })
}

test('the actions sit beside the close button, which keeps the first focus', async ({ page }) => {
  await openMenu(page, BRAND)
  const close = menu(page).getByRole('button', { name: 'Close menu' })
  const toggle = menu(page).getByRole('button', { name: 'Toggle theme' })
  await expect(close).toBeFocused()
  const toggleBox = (await toggle.boundingBox())!
  const closeBox = (await close.boundingBox())!
  expect(toggleBox.x + toggleBox.width).toBeLessThanOrEqual(closeBox.x)
  expect(toggleBox.y + toggleBox.height / 2).toBeCloseTo(closeBox.y + closeBox.height / 2, 0)
  await page.keyboard.press('Shift+Tab')
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(menu(page).getByRole('link', { name: 'Acme' })).toBeFocused()
})

test("the title does not cut a link's focus ring", async ({ page }) => {
  await openMenu(page, BRAND)
  const brand = menu(page).getByRole('link', { name: 'Acme' })
  await expectTarget(brand)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(brand).toBeFocused()
  const { ring, room } = await brand.evaluate((link) => {
    const spreads = [...getComputedStyle(link).boxShadow.matchAll(/0px 0px 0px ([\d.]+)px/g)]
    const box = link.getBoundingClientRect()
    const title = link.closest('h2')!.getBoundingClientRect()
    return {
      ring: Math.max(...spreads.map((match) => Number(match[1]))),
      room: Math.min(
        box.left - title.left,
        box.top - title.top,
        title.right - box.right,
        title.bottom - box.bottom,
      ),
    }
  })
  expect(ring).toBeGreaterThan(0)
  expect(room).toBeGreaterThanOrEqual(ring)
})

for (const width of [390, 320]) {
  test(`a long brand ends in an ellipsis, clear of the actions, at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: PHONE.height })
    await openMenu(page, BRAND)
    const brand = menu(page).getByRole('link', { name: 'Acme' })
    const height = (await brand.boundingBox())!.height
    await brand.evaluate((link) => {
      link.textContent = 'Acme International Research and Development Company'
    })
    const long = page.getByRole('dialog').getByRole('link', { name: /^Acme International/ })
    const { hidden, style, textRight } = await long.evaluate((link) => {
      const { display, textOverflow, paddingRight } = getComputedStyle(link)
      return {
        hidden: link.scrollWidth - link.clientWidth,
        style: { display, textOverflow },
        textRight: link.getBoundingClientRect().right - parseFloat(paddingRight),
      }
    })
    expect(hidden).toBeGreaterThan(0)
    // `text-overflow` does nothing in a flex container.
    expect(style).toEqual({ display: 'inline-block', textOverflow: 'ellipsis' })
    const toggle = (await page.getByRole('button', { name: 'Toggle theme' }).boundingBox())!
    expect(toggle.x - textRight).toBeGreaterThanOrEqual(8)
    expect((await long.boundingBox())!.height).toBe(height)
  })
}
