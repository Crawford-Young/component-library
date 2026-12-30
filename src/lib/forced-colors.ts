/*
 * Selected, checked and current states in forced colours (Windows High Contrast), shared by the
 * components (internal). Forced colours repaint author fills and text and drop box-shadows, so a
 * state drawn with those alone vanishes there. Three ways to mark it, by what the element holds:
 *
 * - plain text or `currentColor` icons: a Highlight fill (`FORCED_FILL`, `FORCED_FILL_ON`, ...);
 * - content with colours of its own: a Highlight line round it, never `forced-color-adjust: none`,
 *   which children inherit and which would leave their author colours on a system background;
 * - colour that carries the meaning (swatches): the author colour kept, with system-colour lines.
 *
 * The fill needs `forced-color-adjust: none`: with `auto`, Chromium paints a Canvas box behind a
 * button's text and hides HighlightText on it. `none` also stops the repaint of the transparent
 * focus outline (see `focus.ts`), so each fill names its focus outline's colour. Every class is a
 * full literal behind `forced-colors:`, so Tailwind's source scan sees it and normal rendering
 * never changes. `Highlight` can be nearly the text colour, so a hue change alone never marks a
 * state.
 */

/** A selected control as a Highlight box. For elements that get their selected classes in JS. */
export const FORCED_FILL =
  'forced-colors:forced-color-adjust-none forced-colors:border-[color:Highlight] forced-colors:bg-[color:Highlight] forced-colors:text-[color:HighlightText] forced-colors:hover:bg-[color:Highlight] forced-colors:hover:text-[color:HighlightText] forced-colors:focus-visible:outline-[color:CanvasText]'

/**
 * {@link FORCED_FILL} for a toggle: Radix's `data-state="on"`, and the ARIA states for when a
 * `TooltipTrigger asChild` around it overwrites `data-state`.
 */
export const FORCED_FILL_ON = [
  'forced-colors:data-[state=on]:forced-color-adjust-none forced-colors:data-[state=on]:border-[color:Highlight] forced-colors:data-[state=on]:bg-[color:Highlight] forced-colors:data-[state=on]:text-[color:HighlightText] forced-colors:data-[state=on]:focus-visible:outline-[color:CanvasText]',
  'forced-colors:aria-pressed:forced-color-adjust-none forced-colors:aria-pressed:border-[color:Highlight] forced-colors:aria-pressed:bg-[color:Highlight] forced-colors:aria-pressed:text-[color:HighlightText] forced-colors:aria-pressed:focus-visible:outline-[color:CanvasText]',
  'forced-colors:aria-checked:forced-color-adjust-none forced-colors:aria-checked:border-[color:Highlight] forced-colors:aria-checked:bg-[color:Highlight] forced-colors:aria-checked:text-[color:HighlightText] forced-colors:aria-checked:focus-visible:outline-[color:CanvasText]',
].join(' ')

/** {@link FORCED_FILL} for Radix's `data-state="active"`. */
export const FORCED_FILL_ACTIVE =
  'forced-colors:data-[state=active]:forced-color-adjust-none forced-colors:data-[state=active]:bg-[color:Highlight] forced-colors:data-[state=active]:text-[color:HighlightText] forced-colors:data-[state=active]:focus-visible:outline-[color:CanvasText]'

/** After {@link FORCED_FILL}, where the focus outline sits inside the box, on the fill. */
export const FORCED_FILL_INNER_FOCUS = 'forced-colors:focus-visible:outline-[color:HighlightText]'

/**
 * A button inside a {@link FORCED_FILL} parent, whose `forced-color-adjust` it inherits: the
 * parent's fill and text show through on hover, and its own focus outline is a system colour.
 */
export const FORCED_FILL_CHILD =
  'forced-colors:hover:bg-transparent forced-colors:hover:text-inherit forced-colors:focus-visible:outline-[color:CanvasText]'

/** The track of a bar or slider: an edge, as an outline so it takes no space and is not clipped. */
export const FORCED_TRACK = 'forced-colors:outline-1 forced-colors:outline-[color:CanvasText]'

/** The filled part of a {@link FORCED_TRACK}. */
export const FORCED_TRACK_FILL = 'forced-colors:bg-[color:Highlight]'

/**
 * A colour swatch: keeps its colour, and `none` keeps box-shadows too. Focus is a Highlight
 * outline outside the selected ring's outer edge (3px out), so the two read apart. Pair with
 * {@link FORCED_SWATCH_SELECTED} or {@link FORCED_SWATCH_REST}, after the swatch's ring classes.
 */
export const FORCED_SWATCH =
  'forced-colors:forced-color-adjust-none forced-colors:ring-offset-[color:Canvas] forced-colors:focus-visible:outline-[color:Highlight] forced-colors:focus-visible:outline-offset-4'

/** The selected swatch's ring, focused or not. */
export const FORCED_SWATCH_SELECTED =
  'forced-colors:ring-[color:CanvasText] forced-colors:focus-visible:ring-[color:CanvasText]'

/** An unselected swatch: focus draws the outline alone, not a ring that would read as selected. */
export const FORCED_SWATCH_REST = 'forced-colors:focus-visible:ring-0'

/**
 * A chart bar or legend swatch: forced colours would repaint it Canvas, and its colour is what
 * says which series it is, so the colour stays, with an edge.
 */
export const FORCED_SERIES =
  'forced-colors:forced-color-adjust-none forced-colors:outline-1 forced-colors:outline-[color:CanvasText]'
