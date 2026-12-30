/*
 * For a control drawn at 16px beside its label (Checkbox, RadioGroupItem): under a finger it answers
 * to 30 by 34px, 7px past the box at each side, 4px above and 14px below. The box, its mark and the
 * layout stay as drawn.
 *
 * The area is an in-flow `::before` whose negative margins cancel its size. Nothing is positioned,
 * so a sticky bar or a pinned column covers the control without a z-index of its own. In-flow areas
 * stack in document order, a later row's over an earlier one's, which sets the reach:
 * - above: 4px, so rows 24px apart (a RadioGroup) each keep their own 24px. Closer rows lose the
 *   difference from below their box, and under about 20px apart from the box.
 * - below: 14px. An inline link, a button or a flex or grid item (a RadioGroup row) that starts
 *   sooner is drawn over it and keeps its taps. A block-level sibling in a plain block parent (a
 *   field, a clickable block, a label row) does not: it loses the overlap, 6px of a field that
 *   starts 8px below.
 * - sides: 7px, inside a `gap-2` even where the control sits on a fraction of a pixel.
 * A scroll container needs that much padding round the control, or it scrolls.
 *
 * A button centres its content, so `::before` starts at the middle only while nothing else in there
 * has height: the mark's wrapper takes COARSE_HIT_AREA_MARK. The end margin and the shared grid cell
 * keep the mark centred when a consumer makes the button `flex` or `grid`.
 */
export const COARSE_HIT_AREA =
  "[@media(pointer:coarse)]:before:-mb-[22px] [@media(pointer:coarse)]:before:-ms-2 [@media(pointer:coarse)]:before:-mt-3 [@media(pointer:coarse)]:before:me-[calc(-100%-0.5rem)] [@media(pointer:coarse)]:before:block [@media(pointer:coarse)]:before:h-[34px] [@media(pointer:coarse)]:before:w-[calc(100%+1rem)] [@media(pointer:coarse)]:before:content-[''] [@media(pointer:coarse)]:before:[grid-area:1/1]"

/** For the wrapper of the mark inside such a control: no height, the mark still drawn centred. */
export const COARSE_HIT_AREA_MARK =
  'flex h-0 [grid-area:1/1] items-center justify-center self-center'

/**
 * For a flex control with something in flow (a Switch's thumb, a Slider's track): the first item sets
 * the text baseline, so the area has to come after it. Its start margin must then also take back the
 * width of what it follows, which each control adds after COARSE_HIT_AREA.
 */
export const COARSE_HIT_AREA_AFTER = '[@media(pointer:coarse)]:before:order-1'
