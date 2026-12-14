/**
 * Internal (#426, not exported from the barrel): forced colours repaint a chip's fill as Canvas, so
 * this edge keeps a clipped chip findable. A border over the box on a pseudo-element, so it takes
 * no layout space: a real border cut 2px from every line box (#345 two-line chips, 15-minute
 * clips). The focus outline there is CanvasText too, so which paints on top never shows. Its
 * element must be a positioned box. Shared with `WeekCalendarView`'s #430 continuation summary.
 */
export const FORCED_COLORS_EDGE =
  "forced-colors:after:pointer-events-none forced-colors:after:absolute forced-colors:after:inset-0 forced-colors:after:rounded-[inherit] forced-colors:after:border forced-colors:after:border-[color:CanvasText] forced-colors:after:content-['']"
