import { cn } from '@/lib/utils'

/*
 * A selected chip's ring sits 1-3px outside it. The view's scroll frame clips there at the last
 * column's right edge (a chip ends 1px short of its column) and at the grid's end (a chip ending
 * there is flush with it, unless a fixed window's after-row follows the grid), so a chip reaching
 * either lost that side of its ring (#436), in normal and forced colours alike. Such a chip
 * redraws a cut side inside its edge, as the focus bands moved inside for a clipping box (#288),
 * on one `::before` box over the chip drawing whichever cut sides it has (right, bottom or both).
 *
 * Normal colours: the outside ring's own pattern moved in, a 2px `--ring` border with a 1px
 * `--background` stripe each side of it (an inset and an outset shadow), so the line meets the
 * page colour on both sides, as the ring does, and reaches 3:1 on any fill (3.77:1 light, 7.84:1
 * dark); `--ring` on a chip fill was 1.2-2.5:1 (#439). The stripe at the edge keeps the line off
 * it, so it never reads as the focus bands' 1px `--ring` band there. With the trigger focused the
 * box steps 3px in from every side, so its lines run inside the focus bands and never across them
 * at a corner. The cluster covers the top right corner; at the other ends the line stops a stripe
 * short of the outside ring's cut end, the 1px page-colour offset between them.
 *
 * Forced colours drop the shadows: Highlight, as #431's outline is, 1px of Canvas inside the
 * chip's 1px (2px focused) `::after` edge. The root is a stacking context (`isolate`) and the box
 * sits at a negative z-index in it: over the fill and the root's focus bands, under the chip's
 * text, the cluster and the `::after` edge. Borders take preflight's `::before` `border: 0 solid`,
 * as the edge does. The shadow is a plain property, not Tailwind's `shadow-*`, whose ring
 * variables a pseudo-element would inherit from the selected root.
 */
const SELECTED_EDGE_CLS =
  "isolate before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:border-ring before:content-[''] has-[>button:focus-visible]:before:inset-[3px] forced-colors:before:border-[color:Highlight]"
const SELECTED_RIGHT_EDGE_CLS =
  'before:right-px before:border-r-2 has-[>button:focus-visible]:before:right-[4px] forced-colors:before:right-0.5 forced-colors:has-[>button:focus-visible]:before:right-[3px]'
const SELECTED_BOTTOM_EDGE_CLS =
  'before:bottom-px before:border-b-2 has-[>button:focus-visible]:before:bottom-[4px] forced-colors:before:bottom-0.5 forced-colors:has-[>button:focus-visible]:before:bottom-[3px]'
/** The page-colour stripes beside each cut side's line, one shadow list per combination. */
const SELECTED_EDGE_STRIPES = {
  right: 'before:[box-shadow:inset_-1px_0_rgb(var(--background)),1px_0_rgb(var(--background))]',
  bottom: 'before:[box-shadow:inset_0_-1px_rgb(var(--background)),0_1px_rgb(var(--background))]',
  corner:
    'before:[box-shadow:inset_-1px_-1px_rgb(var(--background)),1px_0_rgb(var(--background)),0_1px_rgb(var(--background)),1px_1px_rgb(var(--background))]',
} as const

/**
 * Internal (not exported from the barrel): the classes drawing a selected chip's cut sides inside
 * it (#436), or none. Also the #430 continuation summary's cut bottom (#448).
 */
export function selectedEdgeCls(right: boolean, bottom: boolean): string | false {
  if (!right && !bottom) return false
  return cn(
    SELECTED_EDGE_CLS,
    right && SELECTED_RIGHT_EDGE_CLS,
    bottom && SELECTED_BOTTOM_EDGE_CLS,
    SELECTED_EDGE_STRIPES[right && bottom ? 'corner' : right ? 'right' : 'bottom'],
  )
}
