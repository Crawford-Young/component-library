/** Elements carrying this attribute (the widget's own trigger and dialog) are left out of shots. */
export const FEEDBACK_WIDGET_ATTR = 'data-feedback-widget'

// 1x keeps the PNG small enough to post through a serverless route body limit.
const SCREENSHOT_PIXEL_RATIO = 1

/**
 * Renders `root` (default `document.body`) to a PNG data URL with `html-to-image`. The library is
 * an optional peer dependency loaded with a dynamic `import()` on first capture, so apps that never
 * open the widget never download it.
 */
export async function captureFeedbackScreenshot(root?: HTMLElement): Promise<string> {
  const { toPng } = await import('html-to-image')
  return toPng(root ?? document.body, {
    pixelRatio: SCREENSHOT_PIXEL_RATIO,
    cacheBust: true,
    filter: (node: Node) => !(node instanceof Element && node.hasAttribute(FEEDBACK_WIDGET_ATTR)),
  })
}
