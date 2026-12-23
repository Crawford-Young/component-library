import { toSvg } from 'html-to-image'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createScrollRecorder, isScrolled } from './scroll-position'

const PREFIX = 'data:image/svg+xml;charset=utf-8,'

interface Geometry {
  readonly offset?: readonly [width: number, height: number]
  readonly client?: readonly [width: number, height: number]
  readonly border?: number
  readonly rect?: readonly [x: number, y: number, width: number, height: number]
}

// happy-dom lays nothing out.
function layOut(element: Element, { offset, client, border, rect }: Geometry): void {
  const values = {
    offsetWidth: offset?.[0],
    offsetHeight: offset?.[1],
    clientWidth: client?.[0],
    clientHeight: client?.[1],
    clientLeft: border,
    clientTop: border,
  }
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) Object.defineProperty(element, key, { value, configurable: true })
  }
  if (rect !== undefined) element.getBoundingClientRect = () => new DOMRect(...rect)
}

function setUp(html: string, scroll: readonly [left: number, top: number] = [0, 0]): HTMLElement {
  document.body.innerHTML = html
  const root = document.body.firstElementChild as HTMLElement
  const scroller = document.querySelector('[data-scroll]') ?? root
  scroller.scrollLeft = scroll[0]
  scroller.scrollTop = scroll[1]
  return root
}

/** Clones `root` with the real html-to-image, applies the positions, and decodes both SVGs. */
async function render(
  root: HTMLElement,
  fontEmbedCSS?: string,
): Promise<{ before: string; after: string }> {
  const recorder = createScrollRecorder(root)
  const svg = await toSvg(root, {
    skipFonts: true,
    fontEmbedCSS,
    includeStyleProperties: ['display'],
    filter: (node) => {
      const keep = !(node instanceof Element && node.hasAttribute('data-out'))
      if (keep) recorder.keep(node)
      return keep
    },
  })
  const decode = (url: string): string => decodeURIComponent(url.slice(PREFIX.length))
  return { before: decode(svg), after: decode(recorder.apply(svg)) }
}

/** The style the edits left on the first `<name …>` tag that carries `attribute`. */
function styleOf(svg: string, attribute: string): string {
  const tag = new RegExp(`<[^>]*${attribute}[^>]*>`).exec(svg)?.[0] ?? ''
  return / style="([^"]*)"/.exec(tag)?.[1] ?? ''
}

const SNAP = 'scroll-snap-type:both mandatory;scroll-padding:0'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('isScrolled', () => {
  it.each<[readonly [number, number], boolean]>([
    [[0, 0], false],
    [[0, 5], true],
    [[5, 0], true],
    [[-5, 0], true],
  ])('an element at %s: %s', (position, expected) => {
    expect(isScrolled(setUp('<div></div>', position))).toBe(expected)
  })

  it('is false for the element that stands for the window', () => {
    const root = setUp('<div></div>', [0, 5])
    vi.spyOn(document, 'scrollingElement', 'get').mockReturnValue(root)

    expect(isScrolled(root)).toBe(false)
  })
})

describe('createScrollRecorder', () => {
  it('returns the very same SVG when nothing is scrolled', async () => {
    const { before, after } = await render(setUp('<div data-scroll><p>text</p></div>'))

    expect(after).toBe(before)
  })

  it('puts a marker whose snap area is the visible part first in a scrolled block', async () => {
    const root = setUp('<div data-scroll style="padding: 12px 0 0 7px">text</div>', [30, 400])
    layOut(root, { offset: [200, 100], client: [200, 100] })

    const { after } = await render(root)

    // The marker is at (7, 12) of 1x1; the visible part is x 30..230, y 400..500.
    expect(after).toContain(
      '<div style="float:left;width:1px;height:1px;margin:0 -1px -1px 0;' +
        'scroll-snap-align:start;scroll-margin:-388px 222px 487px -23px"></div>text</div>',
    )
    expect(styleOf(after, 'data-scroll')).toContain(SNAP)
  })

  it.each(['flex', 'inline-grid'])(
    'makes the first child in flow the snap area in a %s box, adding no item',
    async (display) => {
      const root = setUp(
        `<div data-scroll style="display: ${display}">
          <i style="position: sticky"></i><i style="position: absolute"></i>
          <i style="display: contents"></i><i style="display: block" data-first></i>
          <i style="display: block" data-second></i>
        </div>`,
        [0, 50],
      )
      // Drawn at half size: offsets from rectangles are doubled.
      layOut(root, { offset: [200, 100], client: [196, 96], border: 2, rect: [10, 10, 100, 50] })
      layOut(root.querySelector('[data-first]')!, { rect: [16, -9, 40, 10] })

      const { after } = await render(root)

      // The child is at (10, 10) of 80x20; the visible part is x 0..196, y 50..146.
      expect(styleOf(after, 'data-first')).toContain(
        'scroll-snap-align:start;scroll-margin:-40px 106px 116px 10px',
      )
      expect(styleOf(after, 'data-second')).not.toContain('scroll-snap')
      expect(after).not.toContain('float:left')
    },
  )

  it('leaves a flex box with no child in flow as it was', async () => {
    const { before, after } = await render(
      setUp('<div data-scroll style="display: flex">text</div>', [0, 50]),
    )

    expect(after).toBe(before)
  })

  // The marker would come after the `::before`, at a place only its layout knows.
  it.each<[string, string, boolean]>([
    ['its first child', '<p data-child></p>', true],
    ['a marker when it has no block child', '<b data-child style="display: inline"></b>', false],
  ])('uses %s in a block with a leading pseudo-element', async (_, child, onChild) => {
    const root = setUp(`<div data-scroll>${child}</div>`, [0, 50])
    const real = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = real(element, pseudo)
      if (element !== root || pseudo !== '::before') return style
      return { content: '"x"', getPropertyValue: () => 'none' } as unknown as CSSStyleDeclaration
    })

    const { after } = await render(root)

    expect(styleOf(after, 'data-child').includes('scroll-snap-align:start')).toBe(onChild)
    expect(after.includes('float:left')).toBe(!onChild)
  })

  it.each([
    ['an input', '<input data-scroll value="text" />'],
    ['a list of options', '<select data-scroll size="2"><option>a</option></select>'],
    ['vertical text', '<div data-scroll style="writing-mode: vertical-rl">text</div>'],
  ])('leaves %s as it was', async (_, html) => {
    const { before, after } = await render(setUp(html, [0, 50]))

    expect(after).toBe(before)
  })

  it('draws a scrolled textarea as a div, which can hold a marker', async () => {
    const root = setUp('<div><textarea data-scroll>a\nb</textarea></div>', [0, 50])

    const { after } = await render(root)

    expect(after).toMatch(/<div [^>]*data-scroll[^>]*><div style="float:left[^>]*><\/div>[^<]*/)
    expect(after).toContain('<br/></div></div>')
    expect(after).not.toContain('textarea')
  })

  it('keeps every scroller, inner ones first, and resets snap areas of the page', async () => {
    const root = setUp(
      `<div data-outer><!-- <b> --><p data-align style="scroll-snap-align: center"></p>
        <section data-out></section>text<section data-scroll></section></div>`,
      [0, 50],
    )
    root.scrollTop = 20

    const { after } = await render(root)

    expect(styleOf(after, 'data-outer')).toContain(SNAP)
    expect(styleOf(after, 'data-scroll')).toContain(SNAP)
    expect(styleOf(after, 'data-align')).toMatch(/;scroll-snap-align:none$/)
    expect(after.match(/float:left/g)).toHaveLength(2)
  })

  it('edits no other element when a clone carries no style', async () => {
    const root = setUp('<div data-scroll><i style="display: block"></i></div>', [0, 50])
    const recorder = createScrollRecorder(root)
    recorder.keep(root.querySelector('i')!)
    const around = (clone: string): string =>
      PREFIX + encodeURIComponent(`<svg><foreignObject>${clone}</foreignObject></svg>`)

    const edited = recorder.apply(around('<div><i style="display: block"></i></div>'))
    expect(decodeURIComponent(edited)).toContain('<i style="display: block"></i>')
    expect(decodeURIComponent(recorder.apply(around('<div></div>')))).not.toContain('snap-type')
  })

  it.each([
    ['a style element', '<style>.x > :first-child { filter: blur(9px) }</style>'],
    ['an svg with one', '<svg><style>.x > :first-child { filter: blur(9px) }</style></svg>'],
  ])('adds and replaces no element on a page with %s in its body', async (_, rules) => {
    const child = '<b style="display: inline"></b><p data-child style="display: block"></p>'
    const box = setUp(`<div><div data-scroll>${child}</div>${rules}</div>`, [0, 50])
    const { after } = await render(box)
    expect(styleOf(after, 'data-scroll')).toContain(SNAP)
    expect(styleOf(after, 'data-child')).toContain('scroll-snap-align:start')
    expect(after).not.toContain('float:left')

    for (const plain of ['<div data-scroll>text</div>', '<textarea data-scroll></textarea>']) {
      const drawn = await render(setUp(`<div>${plain}${rules}</div>`, [0, 50]))
      expect(drawn.after).toBe(drawn.before)
    }
  })

  it('finds the style after an attribute whose text looks like one', async () => {
    const root = setUp('<div data-scroll title="use style=&quot; style=">text</div>', [0, 50])
    root.setAttribute('title', 'use style="x" style=')

    const { after } = await render(root)

    expect(after).toContain('title="use style=&quot;x&quot; style="')
    expect(styleOf(after.replace(/ title="[^"]*"/, ''), 'data-scroll')).toContain(SNAP)
  })

  it('still finds each element when the page changes after the clone', async () => {
    const root = setUp('<div><i></i><p data-scroll>text</p></div>', [0, 50])
    const recorder = createScrollRecorder(root)
    const svg = await toSvg(root, {
      skipFonts: true,
      filter: (node) => {
        recorder.keep(node)
        return true
      },
    })
    root.querySelector('i')!.remove()

    const after = decodeURIComponent(recorder.apply(svg))

    expect(styleOf(after, 'data-scroll')).toContain(SNAP)
  })

  it('follows shadow trees and slotted children', async () => {
    const root = setUp('<x-host><p data-scroll></p><b slot="none"></b></x-host>', [0, 50])
    const shadow = root.attachShadow({ mode: 'open' })
    shadow.innerHTML = '<h1></h1><slot></slot>'
    const slotted = root.querySelector('p')!
    vi.spyOn(shadow.querySelector('slot')!, 'assignedElements').mockReturnValue([slotted])

    const { after } = await render(root)

    expect(styleOf(after, 'data-scroll')).toContain(SNAP)
  })

  it('leaves what html-to-image replaces or copies whole alone', async () => {
    const root = setUp(
      `<div><svg><g data-in-svg></g></svg><canvas data-canvas></canvas>
        <p data-scroll></p></div>`,
      [0, 50],
    )
    const canvas = root.querySelector('canvas')!
    canvas.scrollTop = 30
    vi.spyOn(canvas, 'toDataURL').mockReturnValue('data:image/gif;base64,R0lGODlhAQABAAAAACw=')

    const { after } = await render(root)

    expect(after).toContain('<img')
    expect(after.match(/scroll-snap-type/g)).toHaveLength(1)
    expect(styleOf(after, 'data-scroll')).toContain(SNAP)
  })

  // html-to-image embeds the page's web fonts as a `<style>` before the root's own children.
  it.each([
    ['', 'no style of its own'],
    ['<style>.own { color: red }</style>', 'a style of its own first'],
  ])('scrolls the right child on a page with web fonts and %s (%s)', async (own) => {
    const root = setUp(
      `<main>${own}<p id="one">a</p><div id="two" data-scroll><p>b</p></div></main>`,
      [0, 50],
    )

    const { after } = await render(root, '@font-face { font-family: PF }')

    expect(after).toContain('<style>@font-face')
    expect(styleOf(after, 'id="one"')).not.toContain(SNAP)
    expect(styleOf(after, 'id="two"')).toContain(SNAP)
  })

  describe('the places of elements left out', () => {
    const RULES = '<style>.x + .x { filter: blur(9px) }</style>'
    const HELD = 'style="display:none!important"'

    async function renderBox(inside: string, rules = RULES): Promise<string> {
      const root = setUp(`<main><div data-box>${inside}</div>${rules}</main>`)
      const { after } = await render(root)
      return /<div [^>]*data-box[^>]*>(.*?)<\/div>/.exec(after)![1].replace(/ style="[^!"]*"/g, '')
    }

    it.each([
      ['first', '<i data-out></i><b>1</b>', `<i data-out="" ${HELD}></i><b>1</b>`],
      [
        'between two',
        '<b>1</b><i data-out></i><u data-out></u><b>2</b>',
        `<b>1</b><i data-out="" ${HELD}></i><u data-out="" ${HELD}></u><b>2</b>`,
      ],
      ['last', '<b>1</b>text<i data-out></i>', `<b>1</b>text<i data-out="" ${HELD}></i>`],
      ['alone', '<i data-out></i>', `<i data-out="" ${HELD}></i>`],
    ])('are held where it was %s', async (_, inside, expected) => {
      await expect(renderBox(inside)).resolves.toBe(expected)
    })

    it('are not held without rules of the page to count them', async () => {
      await expect(renderBox('<i data-out></i><b>1</b>', '')).resolves.toBe('<b>1</b>')
    })

    it('carry what a rule selects by, and nothing that loads, runs or is private', async () => {
      const inside = `<img data-out class="a" id="b" aria-label="c" src="https://x.test/d.png"
        srcset="e.png 2x" onclick="f()" x-on:click="g" @click.outside="h" value="i" alt="j" />`
      await expect(renderBox(inside)).resolves.toBe(
        `<img data-out="" class="a" id="b" aria-label="c" ${HELD}></img>`,
      )
    })

    it('match `:empty` only if the element did', async () => {
      await expect(renderBox('<i data-out><!-- a --></i><p data-out>secret</p>')).resolves.toBe(
        `<i data-out="" ${HELD}></i><p data-out="" ${HELD}>-</p>`,
      )
    })

    it('stay valid XML, whatever the names and values', async () => {
      const root = setUp(`<main>${RULES}<p data-out></p></main>`)
      const odd = document.createElement('o.p')
      odd.setAttribute('data-out', 'a"b<c>&\u0001\ud83d\ude00\ud83d')
      root.append(odd)

      const { after } = await render(root)

      expect(after).toContain(`<span data-out="a&quot;b&lt;c>&amp;    " ${HELD}></span>`)
    })

    it('come after the web fonts html-to-image embeds in the root', async () => {
      const root = setUp(`<main><i data-out></i>${RULES}<b>1</b></main>`)
      const { after } = await render(root, '@font-face { font-family: PF }')
      expect(after).toMatch(
        /PF \}<\/style><i data-out="" style="display:none!important"><\/i><style/,
      )
    })
  })

  // Computed sizes of a `content-box` leave out the scrollbars, which the clone adds again.
  it.each<[string, string, Geometry, string]>([
    [
      'hides scrollbars the page does not draw',
      'border: 5px solid red',
      { offset: [210, 110], client: [200, 100] },
      `${SNAP};scrollbar-width:none`,
    ],
    [
      'keeps the ones of a border-box',
      'box-sizing: border-box',
      { offset: [200, 100], client: [185, 100] },
      SNAP,
    ],
    [
      'makes room for the ones of a content-box',
      'box-sizing: content-box; width: 185px; height: 100px',
      { offset: [200, 100], client: [185, 100] },
      `${SNAP};width:200px;height:100px`,
    ],
  ])('%s', async (_, css, geometry, expected) => {
    const root = setUp(`<div data-scroll style="${css}">text</div>`, [0, 50])
    layOut(root, geometry)

    const { after } = await render(root)

    expect(styleOf(after, 'data-scroll').endsWith(`;${expected}`)).toBe(true)
  })
})
