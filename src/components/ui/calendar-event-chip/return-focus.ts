import * as React from 'react'

/** A popover content's handlers that hand focus back to its trigger as it closes. */
export interface ReturnFocusHandlers {
  readonly onInteractOutside: () => void
  readonly onCloseAutoFocus: (event: Event) => void
}

/**
 * Hands focus back to a popover's trigger as it closes without scrolling the page (#452). Radix
 * returns it with a plain `focus()`, which scrolls a trigger the viewport cuts (a strip running
 * the whole day) into view: Escape moved a phone's page 147px. As Radix does, nothing is returned
 * after an interaction outside, so focus stays where the press or Tab sent it.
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
      if (!interactedOutsideRef.current) triggerRef.current?.focus({ preventScroll: true })
      interactedOutsideRef.current = false
    },
  }
}
