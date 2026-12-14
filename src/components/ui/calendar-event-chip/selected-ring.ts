/*
 * Internal (not exported from the barrel): a selected chip's ring, shared with `WeekCalendarView`'s
 * #430 continuation summary, which shows it while any event it lists is selected.
 */

/** The selected ring: 2px of `--ring`, 1px outside the edge. A box-shadow. */
export const SELECTED_RING = 'ring-2 ring-ring ring-offset-1 ring-offset-background'

/**
 * The selected ring in forced colours (#431), which drop it as a box-shadow: a 2px Highlight
 * outline 1px outside the edge, where the ring sits in normal colours. The root's outline is also
 * the focus indicator there, 2px inside the edge, so a selected chip keeps the outline as its
 * selection when its trigger takes focus and shows focus by thickening the 1px `::after` edge to
 * 2px instead: rest, focus, selection and both read apart. Forced colours only, so normal colours
 * paint as before. Its element draws the `FORCED_COLORS_EDGE` and `CHILD_FOCUS_BANDS`, with its
 * trigger a direct child button; apply it after any `className`, so an `outline-0` cannot drop it.
 */
export const SELECTED_FORCED_COLORS =
  'forced-colors:outline forced-colors:outline-2 forced-colors:outline-offset-1 forced-colors:outline-[color:Highlight] forced-colors:has-[>button:focus-visible]:outline-offset-1 forced-colors:has-[>button:focus-visible]:outline-[color:Highlight] forced-colors:has-[>button:focus-visible]:after:border-2'
