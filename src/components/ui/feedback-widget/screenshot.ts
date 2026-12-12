import { openScreenshotWindow } from './capture'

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
 * While it runs, the feedback capture leaves out html-to-image's own fetched-resource warns, which
 * carry the URL it failed to fetch (#273).
 */
export async function captureFeedbackScreenshot(
  root?: HTMLElement,
  options: FeedbackScreenshotOptions = {},
): Promise<string> {
  const close = openScreenshotWindow()
  try {
    return await renderPng(root, options)
  } finally {
    close()
  }
}

async function renderPng(
  root: HTMLElement | undefined,
  options: FeedbackScreenshotOptions,
): Promise<string> {
  const { toPng } = await import('html-to-image')
  const viewport = root === undefined && (options.scope ?? 'viewport') === 'viewport'
  return toPng(root ?? (viewport ? document.documentElement : document.body), {
    pixelRatio: Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO),
    cacheBust: true,
    imagePlaceholder: TRANSPARENT_PIXEL,
    onImageErrorHandler: () => undefined,
    filter: (node: Node) => !(node instanceof Element && node.hasAttribute(FEEDBACK_WIDGET_ATTR)),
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
