import { SCREENSHOT_FETCH_INIT, openScreenshotWindow } from './capture'

/** Elements carrying this attribute (the widget's own trigger and dialog) are left out of shots. */
export const FEEDBACK_WIDGET_ATTR = 'data-feedback-widget'

// Capped at 2x: sharper than 1x for what the owner sees, still small enough to post through a
// serverless route body limit.
const MAX_PIXEL_RATIO = 2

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
 * default only the visible viewport (the document shifted by the scroll offset and cropped to the
 * window size); `{ scope: 'page' }` renders the whole `document.body`. A given `root` is always
 * rendered whole. The library is a regular dependency (as an optional peer it broke consumer
 * builds that never use the widget: bundlers resolve the import even in unused chunks) loaded with
 * a dynamic `import()` on first capture, so apps that never open the widget never download it.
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

const SCROLL_LOCK_ATTR = 'data-scroll-locked'

/**
 * The open dialog's scroll lock (react-remove-scroll) sets `overflow: hidden !important` on the
 * body through this attribute, and html-to-image clones both: on a `html, body { height: 100% }`
 * page the clone is clipped to the body box and everything below the viewport height minus the
 * scroll offset renders blank. Lifts it for the capture and returns the restore, which only puts
 * it back while the widget dialog is still mounted: a dialog closed mid-capture has already
 * removed the lock, and re-adding it would freeze the page's scroll.
 */
function liftScrollLock(): () => void {
  const value = document.body.getAttribute(SCROLL_LOCK_ATTR)
  if (value === null) return () => undefined
  document.body.removeAttribute(SCROLL_LOCK_ATTR)
  return () => {
    if (document.querySelector(`[role="dialog"][${FEEDBACK_WIDGET_ATTR}]`) !== null) {
      document.body.setAttribute(SCROLL_LOCK_ATTR, value)
    }
  }
}

async function renderPng(
  root: HTMLElement | undefined,
  options: FeedbackScreenshotOptions,
): Promise<string> {
  const { toPng } = await import('html-to-image')
  const restoreScrollLock = liftScrollLock()
  try {
    return await render(toPng, root, options)
  } finally {
    restoreScrollLock()
  }
}

async function render(
  toPng: typeof import('html-to-image').toPng,
  root: HTMLElement | undefined,
  options: FeedbackScreenshotOptions,
): Promise<string> {
  const viewport = root === undefined && (options.scope ?? 'viewport') === 'viewport'
  return toPng(root ?? (viewport ? document.documentElement : document.body), {
    pixelRatio: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO),
    cacheBust: true,
    fetchRequestInit: SCREENSHOT_FETCH_INIT,
    imagePlaceholder: TRANSPARENT_PIXEL,
    onImageErrorHandler: () => undefined,
    filter: (node: Node) => !isWidgetNode(node),
    ...(viewport
      ? {
          width: window.innerWidth,
          height: window.innerHeight,
          style: {
            // Not a transform: that would make the clone the containing block of `position: fixed`
            // elements, placing them at the top of the document (cropped out) instead of the viewport.
            marginLeft: `${-window.scrollX}px`,
            marginTop: `${-window.scrollY}px`,
          },
        }
      : {}),
  })
}
