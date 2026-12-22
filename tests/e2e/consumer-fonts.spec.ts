import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// A consumer app's own fonts against the library's defaults, in a real cascade: which sheet
// loads first, where the theme class sits and which layer a rule is in all decide the winner.

const COMPILER = join(__dirname, 'compile-consumer.mjs')
const STYLES = join(__dirname, '../../src/styles')
const TAILWIND = `@import 'tailwindcss' source(none);`
const LIBRARY = ['tokens.css', 'base.css', 'themes/carsickyak.css']
  .map((file) => `@import '${join(STYLES, file)}';`)
  .join('\n')
const CONFIG = [
  `@config '${join(__dirname, '../unit/fixtures/consumer.tailwind.config.ts')}';`,
  `@source inline('font-sans font-serif font-mono');`,
].join('\n')

const FONTS = `--font-sans: AppSans; --font-serif: AppSerif; --font-mono: AppMono;`
/** What `next/font`'s `variable` class compiles to. */
const NEXT_FONT = `.next-font { ${FONTS} }`

interface Consumer {
  readonly theme?: string
  readonly before?: string
  readonly after?: string
  readonly html?: string
  readonly body?: string
}

interface Fonts {
  readonly page: string
  readonly sans: string
  readonly serif: string
  readonly mono: string
}

const IMPORT_ORDERS = [
  ['tailwindcss first', false],
  ['the library first', true],
] as const

for (const [order, libraryFirst] of IMPORT_ORDERS) {
  test.describe(`consumer fonts, importing ${order}`, () => {
    async function fontsOf(page: Page, consumer: Consumer): Promise<Fonts> {
      const imports = libraryFirst ? [LIBRARY, TAILWIND] : [TAILWIND, LIBRARY]
      const input = [...imports, CONFIG, consumer.theme ?? ''].join('\n')
      const css = execFileSync(process.execPath, [COMPILER], {
        input,
        encoding: 'utf8',
        stdio: 'pipe',
      })
      await page.setContent(`<!doctype html>
        <html class="${consumer.html ?? ''}">
          <head>
            <style>${consumer.before ?? ''}</style>
            <style>${css}</style>
            <style>${consumer.after ?? ''}</style>
          </head>
          <body class="${consumer.body ?? ''}">
            <p id="page">a</p>
            <p id="sans" class="font-sans">a</p>
            <p id="serif" class="font-serif">a</p>
            <p id="mono" class="font-mono">a</p>
          </body>
        </html>`)
      return page.evaluate(() => {
        const first = (id: string): string =>
          getComputedStyle(document.getElementById(id) as HTMLElement).fontFamily.split(',')[0]
        return {
          page: first('page'),
          sans: first('sans'),
          serif: first('serif'),
          mono: first('mono'),
        }
      })
    }

    const APP_FONTS: Fonts = {
      page: 'AppSans',
      sans: 'AppSans',
      serif: 'AppSerif',
      mono: 'AppMono',
    }

    const overrides: readonly (readonly [string, Consumer])[] = [
      ['a next/font class loaded before the library', { before: NEXT_FONT, html: 'next-font' }],
      ['a next/font class loaded after the library', { after: NEXT_FONT, html: 'next-font' }],
      [
        'a next/font class on the themed element',
        { before: NEXT_FONT, html: 'next-font theme-carsickyak' },
      ],
      [
        'a next/font class above the themed element',
        { after: NEXT_FONT, html: 'next-font', body: 'theme-carsickyak' },
      ],
      [
        'a next/font class below the themed element',
        { before: NEXT_FONT, html: 'theme-carsickyak', body: 'next-font' },
      ],
      ['a `:root` rule', { before: `:root { ${FONTS} }`, html: 'theme-carsickyak' }],
      ['a Tailwind `@theme` block', { theme: `@theme { ${FONTS} }`, html: 'theme-carsickyak' }],
    ]
    for (const [name, consumer] of overrides) {
      test(`${name} wins`, async ({ page }) => {
        expect(await fontsOf(page, consumer)).toEqual(APP_FONTS)
      })
    }

    test('falls back to the library defaults when the app sets none', async ({ page }) => {
      expect(await fontsOf(page, {})).toEqual({
        page: 'system-ui',
        sans: 'system-ui',
        serif: 'ui-serif',
        mono: 'ui-monospace',
      })
      expect((await fontsOf(page, { html: 'theme-carsickyak' })).serif).toBe('Georgia')
      expect((await fontsOf(page, { body: 'theme-carsickyak' })).serif).toBe('Georgia')
    })
  })
}
