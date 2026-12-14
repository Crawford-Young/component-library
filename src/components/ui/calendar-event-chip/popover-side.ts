/** Gap Radix keeps between a popover and the viewport edge, in px. */
export const POPOVER_COLLISION_PADDING_PX = 8

/**
 * Internal (not exported from the barrel): which side a popover `widthPx` wide opens on beside
 * `el`. Radix only flips `right` to `left`; neither fits beside a narrow trigger on a phone (#206),
 * so the popover drops below it there, where Radix's shift keeps it inside the viewport. The
 * chip's event popover and `WeekCalendarView`'s #430 continuation list.
 */
export function popoverSideFor(el: HTMLElement, widthPx: number): 'right' | 'bottom' {
  const rect = el.getBoundingClientRect()
  const needed = widthPx + POPOVER_COLLISION_PADDING_PX
  return window.innerWidth - rect.right >= needed || rect.left >= needed ? 'right' : 'bottom'
}
