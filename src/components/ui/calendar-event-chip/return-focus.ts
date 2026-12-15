import * as React from 'react'

/** A popover content's handlers that hand focus back to its trigger as it closes. */
export interface ReturnFocusHandlers {
  readonly onInteractOutside: () => void
  readonly onCloseAutoFocus: (event: Event) => void
}

/** Whether the viewport shows any of `el`. */
function onScreen(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth
}

/**
 * Hands focus back to a popover's trigger as it closes without scrolling the page while the
 * viewport shows any of the trigger (#452). Radix returns it with a plain `focus()`, which scrolls
 * a trigger the viewport cuts (a strip running the whole day) into view: Escape moved a phone's
 * page 147px. A trigger the page was scrolled wholly away from is still scrolled back into view,
 * so focus never lands off screen. As Radix does, nothing is returned after an interaction
 * outside, so focus stays where the press or Tab sent it.
 */
export function useReturnFocus(
  triggerRef: React.RefObject<HTMLElement | null>,
): ReturnFocusHandlers {
  const interactedOutsideRef = React.useRef(false)
  return {
    onInteractOutside: () => {
      interactedOutsideRef.current = true
    },
    onCloseAutoFocus: (event) => {
      event.preventDefault()
      const trigger = triggerRef.current
      if (!interactedOutsideRef.current && trigger !== null) {
        trigger.focus({ preventScroll: onScreen(trigger) })
      }
      interactedOutsideRef.current = false
    },
  }
}
