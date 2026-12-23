import { SCREENSHOT_FETCH_INIT, openScreenshotWindow } from './capture'
import { createScrollRecorder, isScrolled } from './scroll-position'

/** Elements carrying this attribute (the widget's own trigger and dialog) are left out of shots. */
export const FEEDBACK_WIDGET_ATTR = 'data-feedback-widget'

// Capped at 2x: sharper than 1x for what the owner sees, still small enough to post through a
// serverless route body limit.
const MAX_PIXEL_RATIO = 2

// The longest side of a canvas browsers still draw, and the one html-to-image scales down to.
const MAX_CANVAS_SIDE = 16384

// A 1x1 transparent PNG: drawn in place of an `<img>` whose fetch fails (CSP `connect-src`, CORS,
// offline), so one blocked avatar leaves a blank box instead of rejecting the whole capture.
const TRANSPARENT_PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

/** `viewport` (default): what is on screen right now. `page`: the whole document body. */
export type FeedbackScreenshotScope = 'viewport' | 'page'

export interface FeedbackScreenshotOptions {
  readonly scope?: FeedbackScreenshotScope
}

/**
 * Renders the page to a PNG data URL with `html-to-image`, at `min(devicePixelRatio, 2)`. By
 * default only the visible viewport (`document.body` shifted by the scroll offset and cropped to
 * the window size, on the page's canvas colour); `{ scope: 'page' }` renders the whole body. Both
 * override a body scroll lock on the clone only; the live page is never modified. A given `root`
 * is always rendered whole, as is. Containers scrolled on their own show their current position in
 * every case. Cloning runs on the main thread: on a dense page the page (and
 * an open dialog) can stop responding until the clone finishes. The library is a regular
 * dependency (as an optional peer it broke consumer builds that never use the widget: bundlers
 * resolve the import even in unused chunks) loaded with a dynamic `import()` on first capture, so
 * apps that never open the widget never download it.
 * While it runs, the feedback capture leaves out html-to-image's own requests and the warns and
 * errors that name a URL it fetched or read (#273, #328); the app's own requests and lines stay.
 */
export async function captureFeedbackScreenshot(
  root?: HTMLElement,
  options: FeedbackScreenshotOptions = {},
): Promise<string> {
  const close = openScreenshotWindow(libraryStylesheetUrls)
  try {
    return await renderPng(root, options)
  } finally {
    close()
  }
}

/**
 * The stylesheet URLs html-to-image 1.11 fetches with a bare `fetch(url)` (`embed-webfonts.js`
 * `getCSSRules`): each readable sheet's `@import` hrefs as written, and the href of a sheet whose
 * rules it cannot read (cross-origin). Same walk and the same `IMPORT_RULE` test as the library.
 * Walked when such a fetch is made, not when the capture starts: html-to-image calls `fetch` in
 * the same synchronous pass over `document.styleSheets`, so a sheet that loaded mid-capture is in
 * both walks (#334).
 */
function libraryStylesheetUrls(): string[] {
  const urls: string[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        if (rule.type === CSSRule.IMPORT_RULE) urls.push((rule as CSSImportRule).href)
      }
    } catch {
      if (sheet.href !== null) urls.push(sheet.href)
    }
  }
  return urls
}

/**
 * The widget's own trigger and dialog content, plus the dialog's backdrop: Radix renders it as
 * the sibling just before the content, and the dialog is open while the capture runs (#621).
 */
function isWidgetNode(node: Node): boolean {
  if (!(node instanceof Element)) return false
  return (
    node.hasAttribute(FEEDBACK_WIDGET_ATTR) ||
    node.nextElementSibling?.matches(`[role="dialog"][${FEEDBACK_WIDGET_ATTR}]`) === true
  )
}

type LibraryOptions = NonNullable<Parameters<typeof import('html-to-image').toSvg>[1]>

// What `getComputedStyle` reports for an unset background.
const TRANSPARENT = 'rgba(0, 0, 0, 0)'

/**
 * The canvas colour the live page shows behind its content: the root's background, else the
 * body's (CSS propagates either to the canvas). The clone gets no such propagation, so without it
 * any area the shifted body box does not cover would come out transparent. html-to-image also
 * paints this colour on the root clone, so `viewportOptions` restores the body's own background.
 */
function canvasBackground(): string | undefined {
  for (const element of [document.documentElement, document.body]) {
    const color = getComputedStyle(element).backgroundColor
    if (color !== '' && color !== TRANSPARENT) return color
  }
  return undefined
}

/**
 * Clone-only overrides on the body, the capture root. The open dialog's scroll lock
 * (react-remove-scroll) gives the live body `overflow: hidden !important`; html-to-image copies
 * that computed value onto the clone, and in the clone it no longer propagates to the viewport,
 * so on a `html, body { height: 100% }` page everything past the body box rendered blank (#621).
 * Overriding it on the clone leaves the live lock, its scrollbar compensation and any nested lock
 * untouched while the capture runs.
 */
const UNLOCKED_BODY: Readonly<Record<string, string>> = {
  overflow: 'visible',
  overflowX: 'visible',
  overflowY: 'visible',
}

/** The overrides, unless the body is a scroller of its own, which has to stay one to be scrolled. */
function bodyOverflow(): Readonly<Record<string, string>> {
  return isScrolled(document.body) ? {} : UNLOCKED_BODY
}

function viewportOptions(): LibraryOptions {
  const body = document.body
  const { height, marginLeft, marginTop } = getComputedStyle(body)
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: canvasBackground(),
    style: {
      ...bodyOverflow(),
      // html-to-image writes the frame's height, which would move the end of a scrolled body.
      ...(isScrolled(body) ? { height } : {}),
      // html-to-image writes `backgroundColor` onto the root clone; `style` is applied after it,
      // so the body keeps its own colour while the canvas around it gets the page's.
      backgroundColor: getComputedStyle(body).backgroundColor,
      // The live body's laid-out width, not the frame width html-to-image would otherwise write
      // onto the root box (descendants keep their own computed widths either way).
      width: `${body.getBoundingClientRect().width}px`,
      // Not a transform: that would make the clone the containing block of `position: fixed`
      // elements, placing them at the top of the document (cropped out) instead of the viewport.
      marginLeft: `${(parseFloat(marginLeft) || 0) - window.scrollX}px`,
      marginTop: `${(parseFloat(marginTop) || 0) - window.scrollY}px`,
    },
  }
}

// html-to-image reads every listed property of every node, so the list leaves out what cannot show
// in a still picture. Excluded rather than included: an unknown or new property is always kept.
// `will-change`, `contain`, `perspective`, `container-type` and `view-transition-*` stay, since they
// can make stacking or containing blocks, and so do `scroll-snap-*`, `scroll-margin-*` and
// `scroll-padding-*`, since a snap container starts at its first snap position.
const MOTION_AND_INPUT_PROPERTY =
  /^(transition|trigger-scope|scroll-(behavior|axis-lock)|interest-delay|cursor$|pointer-events$|touch-action$)/

// A scroll-driven animation stands where its timeline puts it, so these stay or go together.
const ANIMATION_PROPERTY = /^(animation|timeline|(scroll|view)-timeline)/

const PHYSICAL_SIDE = { 'block-start': 'top', 'block-end': 'bottom' } as const
const PHYSICAL_EDGE = { ...PHYSICAL_SIDE, 'inline-start': 'left', 'inline-end': 'right' } as const

/** The physical name of a logical property (horizontal left-to-right), or the name unchanged. */
function physicalName(name: string): string {
  return name
    .replace(/inline-size$/, 'width')
    .replace(/block-size$/, 'height')
    .replace(/^(overflow|overscroll-behavior)-inline$/, '$1-x')
    .replace(/^(overflow|overscroll-behavior)-block$/, '$1-y')
    .replace(
      /(inset-)?(block|inline)-(start|end)/,
      (side) => PHYSICAL_EDGE[side.replace('inset-', '') as keyof typeof PHYSICAL_EDGE],
    )
    .replace(
      /(start|end)-(start|end)-(radius|shape)$/,
      (_, block: string, inline: string, kind: string) =>
        `${block === 'start' ? 'top' : 'bottom'}-${inline === 'start' ? 'left' : 'right'}-${kind}`,
    )
}

/**
 * The CSS text the clone carries as written, which it resolves itself: every inline `style` (kept
 * under the copied values, so a wrapper's `--series: rgb(var(--chart-1))` still needs `--chart-1`),
 * all attributes inside an `<svg>` (html-to-image styles none of its children), and `<style>`
 * elements.
 */
function clonedCssTexts(scope: ParentNode, texts: string[] = []): string[] {
  // Not `instanceof Element`: a framed body belongs to its own window's classes.
  const own = 'getAttribute' in scope ? [scope as Element] : []
  for (const element of [...own, ...Array.from(scope.querySelectorAll('*'))]) {
    if (element.shadowRoot !== null) clonedCssTexts(element.shadowRoot, texts)
    // Not `instanceof`: a frame inside a frame belongs to the outer frame's classes.
    if (element.localName === 'iframe') {
      const body = (element as HTMLIFrameElement).contentDocument?.body
      if (body) clonedCssTexts(body, texts)
    }
    if (element.localName === 'style') {
      texts.push(String(element.textContent))
    } else if (element.closest('svg') !== null) {
      for (const attribute of Array.from(element.attributes)) texts.push(attribute.value)
    } else {
      texts.push(element.getAttribute('style') ?? '')
    }
  }
  return texts
}

// Any `--name`, not only inside `var()`: a `@container style(--mode: dark)` reads one too.
function referencedCustomProperties(texts: readonly string[]): Set<string> {
  const names = new Set<string>()
  for (const text of texts) {
    const unescaped = text.replace(/\\/g, '')
    for (const [name] of unescaped.matchAll(/--[^\s,:;(){}]+/g)) names.add(name)
  }
  return names
}

// One array, refilled per capture: html-to-image keeps the first array it is given for the life of
// the page, for every caller sharing the module (`getStyleProperties` in its `lib/util.js`).
const styleProperties: string[] = []

function liveStyleProperties(): string[] {
  return Array.from(getComputedStyle(document.documentElement))
}

function stillPictureProperties(): string[] {
  const live = liveStyleProperties()
  const listed = new Set(live)
  const texts = clonedCssTexts(document.body)
  const referenced = referencedCustomProperties(texts)
  // An animation the clone carries as written may be switched off by a rule it does not carry.
  const animated = texts.some((text) => text.includes('animation'))
  return live.filter((name) => {
    if (name.startsWith('--')) return referenced.has(name)
    if (ANIMATION_PROPERTY.test(name)) return animated
    const physical = physicalName(name)
    return !MOTION_AND_INPUT_PROPERTY.test(name) && (physical === name || !listed.has(physical))
  })
}

function refill(properties: readonly string[]): void {
  styleProperties.splice(0, styleProperties.length, ...properties)
}

// Painted even when `display: none`, or changing what else is painted: `<style>` rules apply, a
// `<source>` picks the image, a select shows a hidden option's label, a `<details>` without its
// `<summary>` draws a default one, and a `<datalist>` gives a range input its ticks.
const KEPT_WHEN_HIDDEN = new Set([
  'svg',
  'style',
  'source',
  'option',
  'optgroup',
  'summary',
  'datalist',
])

/**
 * A `display: none` element paints nothing. An `<svg>` stays, since its sprites and gradients paint
 * wherever a visible element refers to them, and so does a wrapper of anything that still counts.
 */
function isUnpainted(node: Node): boolean {
  if (!(node instanceof Element) || getComputedStyle(node).display !== 'none') return false
  return (
    !KEPT_WHEN_HIDDEN.has(node.localName) && node.querySelector('svg, style, datalist') === null
  )
}

// Selectors that match by an element's siblings or content.
const COUNTING_SELECTOR = /:(?:first|last|only|nth|has|empty)|[+~]/i

// Never copied when hidden: html-to-image turns the first two into pictures and rejects when it
// cannot (no source, or pixels of another site's), and copies what the other two show, not them.
const LEFT_OUT_WHEN_HIDDEN = new Set(['canvas', 'video', 'iframe', 'slot'])

/**
 * Whether a `<style>` the clone keeps matches elements by their siblings. Leaving a hidden element
 * out would shift such a rule to another element, and could uncover what it masks.
 */
function countsSiblings(root: HTMLElement): boolean {
  return Array.from(root.querySelectorAll('style')).some((style) =>
    COUNTING_SELECTOR.test(style.textContent as string),
  )
}

/**
 * Which nodes the clone gets. With `keepHidden`, a hidden element still counts as a sibling, but
 * none of its contents are copied: they can be most of a page.
 */
function createNodeFilter(keepHidden: boolean): (node: Node) => boolean {
  const emptied = new WeakSet<Node>()
  return (node) => {
    const { parentNode } = node
    const parent = parentNode instanceof ShadowRoot ? parentNode.host : parentNode
    if (isWidgetNode(node) || (parent !== null && emptied.has(parent))) return false
    if (!isUnpainted(node)) return true
    if (!keepHidden || LEFT_OUT_WHEN_HIDDEN.has((node as Element).localName)) return false
    emptied.add(node)
    return true
  }
}

/** Draws an SVG data URL as html-to-image's own `toCanvas` does, to the same size and colour. */
async function rasterize(svg: string, ratio: number, background?: string): Promise<string> {
  const image = new Image()
  await new Promise((resolve, reject) => {
    image.onload = resolve
    image.onerror = reject
    image.decoding = 'async'
    image.src = svg
  })
  await image.decode()
  await new Promise(requestAnimationFrame)
  // From the text: the picture's `naturalWidth` is rounded.
  const [width, height] = Array.from(svg.matchAll(/%20(?:width|height)%3D%22([\d.]+)/g))
    .slice(0, 2)
    .map((match) => Number(match[1]) * ratio)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const longest = Math.max(canvas.width, canvas.height)
  if (longest > MAX_CANVAS_SIDE) {
    canvas.width = (canvas.width * MAX_CANVAS_SIDE) / longest
    canvas.height = (canvas.height * MAX_CANVAS_SIDE) / longest
  }
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  if (background !== undefined) {
    context.fillStyle = background
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL()
}

async function renderPng(
  root: HTMLElement | undefined,
  options: FeedbackScreenshotOptions,
): Promise<string> {
  const { toSvg } = await import('html-to-image')
  const viewport = root === undefined && (options.scope ?? 'viewport') === 'viewport'
  const scoped: LibraryOptions =
    root !== undefined ? {} : viewport ? viewportOptions() : { style: { ...bodyOverflow() } }
  const node = root ?? document.body
  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
  const scroll = createScrollRecorder(node)
  const isCloned = createNodeFilter(countsSiblings(node))
  refill(stillPictureProperties())
  try {
    const svg = await toSvg(node, {
      cacheBust: true,
      fetchRequestInit: SCREENSHOT_FETCH_INIT,
      imagePlaceholder: TRANSPARENT_PIXEL,
      onImageErrorHandler: () => undefined,
      includeStyleProperties: styleProperties,
      filter: (child: Node) => {
        const keep = isCloned(child)
        if (keep) scroll.keep(child)
        return keep
      },
      ...scoped,
    })
    return await rasterize(scroll.apply(svg), pixelRatio, scoped.backgroundColor)
  } finally {
    // Whole again, so a consumer's own html-to-image calls, which share the array, miss nothing.
    refill(liveStyleProperties())
  }
}
