/*
 * Focus outline class strings shared by the components (internal, except FOCUS_BANDS).
 *
 * Forced colours (Windows High Contrast) drop box-shadows, so a ring or band drawn as a shadow
 * vanishes there; they repaint an outline, a transparent one included. Tailwind 3's
 * `outline-none` is a 2px transparent outline, Tailwind 4's is `outline-style: none`, and
 * consumers compile these classes with either (#293). So these spell the outline out in
 * standard utilities (style, width, colour, offset), which emit the same declarations under
 * both, and which `cn` (twMerge) drops when a consumer passes its own `outline-*` colour. Each
 * string is a full literal, so Tailwind's content scan sees every class.
 */

/** Hides the browser outline on keyboard focus but keeps one forced colours repaint. */
export const FOCUS_OUTLINE =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:outline-offset-2'

/**
 * For menu items, which take focus on hover and arrow keys: the transparent outline on the
 * focused item only, inside its box.
 */
export const MENU_ITEM_FOCUS_OUTLINE =
  'focus:outline focus:outline-2 focus:outline-transparent focus:-outline-offset-2'

/**
 * {@link FOCUS_OUTLINE} on any focus, mouse included: for the controls that hid the outline with
 * `focus:` and draw their own ring under that variant (#308).
 */
export const ANY_FOCUS_OUTLINE =
  'focus:outline focus:outline-2 focus:outline-transparent focus:outline-offset-2'

/**
 * For cmdk items, which never take focus: the input keeps it and `aria-selected` /
 * `data-selected` mark the active item, so the outline follows that, inside the item's box (#308).
 */
export const SELECTED_ITEM_OUTLINE =
  'data-[selected=true]:outline data-[selected=true]:outline-2 data-[selected=true]:outline-transparent data-[selected=true]:-outline-offset-2'

/**
 * On the row around an input that fills a clipping box edge to edge, where an outline of the
 * input's own would be cut off: the outline inside the row's edge while the input has focus. The
 * input then draws none (#308).
 */
export const CHILD_INPUT_FOCUS_OUTLINE =
  'has-[input:focus-visible]:outline has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-transparent has-[input:focus-visible]:-outline-offset-2'

/**
 * On the input inside a row that draws {@link CHILD_INPUT_FOCUS_OUTLINE}: the input drops its own
 * outline only in forced colours and only where `:has()` works, since the row's outline is then
 * the one shown. Elsewhere the input keeps {@link FOCUS_OUTLINE}'s overridable outline, so a
 * consumer's `focus-visible:outline-*` still draws (#308).
 */
export const CHILD_INPUT_HANDOFF =
  'supports-[selector(:has(*))]:forced-colors:focus-visible:[outline-style:none]'

/*
 * Calendar focus bands (#288, #295): `--ring` at the edge (against the page), the text colour
 * inside it (against the fill). Inset, so an element clipping its content never cuts them.
 * Forced colours draw the transparent outline in their place, 2px inside the edge (#304: one
 * source for the chip and the month pill).
 */

/**
 * The bands on the focused element itself. Exported from the package barrel, so a consumer's own
 * cells (e.g. a custom `MiniMonth` header) match the library's. Tailwind only emits a class it
 * finds as a literal in a scanned file: the consumer must `@source` the package's `src/` (this
 * file is published there), because `dist/` holds the string only in a shared chunk.
 */
export const FOCUS_BANDS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:-outline-offset-2 focus-visible:shadow-[inset_0_0_0_1px_rgb(var(--ring)),inset_0_0_0_3px_currentColor]'

/**
 * The bands on a parent whose direct child button has focus. The outline only in forced
 * colours: elsewhere the bands show and an outline would be a second, invisible ring.
 */
export const CHILD_FOCUS_BANDS =
  'has-[>button:focus-visible]:shadow-[inset_0_0_0_1px_rgb(var(--ring)),inset_0_0_0_3px_currentColor] forced-colors:has-[>button:focus-visible]:outline forced-colors:has-[>button:focus-visible]:outline-2 forced-colors:has-[>button:focus-visible]:outline-transparent forced-colors:has-[>button:focus-visible]:-outline-offset-2'

/**
 * On a child whose parent draws {@link CHILD_FOCUS_BANDS}: where `:has()` works, the child drops
 * its own {@link FOCUS_BANDS}; where it does not (Firefox <121, Safari <15.4), they are the only
 * focus indicator (#294). A positive check, since Safari <14.1 lacks `selector()` too. `[outline-style:none]` stays an
 * arbitrary property: no standard utility is `outline-style: none` in both majors.
 */
export const HAS_HANDOFF =
  'supports-[selector(:has(*))]:focus-visible:shadow-none supports-[selector(:has(*))]:focus-visible:[outline-style:none]'
