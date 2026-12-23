/*
 * For a control drawn at 16px beside its label (Checkbox, RadioGroupItem): under a finger it answers
 * to a 44px square around it, while the box and the layout stay as drawn.
 *
 * Rows of these sit closer than 44px (24px in a RadioGroup), so whole squares would overlap and the
 * later row would take presses made on the row above. Two areas instead: `before` is the square, and
 * `after`, raised over any neighbour's square, is the 24px band each control always answers for.
 *
 * `:where()` gives `relative` no weight, so a consumer's `absolute` still wins; it is coarse-only
 * because a positioned control in a scrolled table draws over a pinned column. A scroll container
 * needs 14px of padding round the control to fit the square, or it scrolls.
 */
export const COARSE_HIT_AREA = [
  '[@media(pointer:coarse)]:[:where(&)]:relative',
  "[@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:left-1/2 [@media(pointer:coarse)]:before:top-1/2 [@media(pointer:coarse)]:before:size-11 [@media(pointer:coarse)]:before:-translate-x-1/2 [@media(pointer:coarse)]:before:-translate-y-1/2 [@media(pointer:coarse)]:before:content-['']",
  "[@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:left-1/2 [@media(pointer:coarse)]:after:top-1/2 [@media(pointer:coarse)]:after:z-[1] [@media(pointer:coarse)]:after:h-6 [@media(pointer:coarse)]:after:w-11 [@media(pointer:coarse)]:after:-translate-x-1/2 [@media(pointer:coarse)]:after:-translate-y-1/2 [@media(pointer:coarse)]:after:content-['']",
].join(' ')
