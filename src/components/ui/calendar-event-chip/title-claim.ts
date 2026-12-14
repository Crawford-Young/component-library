/**
 * The title claim in em (#287): a first glyph and an ellipsis. Internal, not in the barrel.
 * `CalendarEventChip`'s `TITLE_FIT` spells these as static Tailwind class literals (the JIT cannot
 * read a constant), pinned to them by `title-claim.test.ts`.
 */
export const TITLE_CLAIM_EM = 2.15
/** The claim in em where the title's first glyph is an emoji. */
export const EMOJI_TITLE_CLAIM_EM = 2.4
