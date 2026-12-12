/** How long (ms) after the finger lifts the guard waits for the click that release produces. */
export const CLICK_GUARD_EXPIRY_MS = 500

/**
 * Swallows the one click that ends a touch long-press, wherever it lands (#280). A long press
 * that selects a chip mounts the view's selection toolbar, which can shift the grid under the
 * still-held finger, so the release's click hit-tests onto a different event. Listens in the
 * capture phase on `doc`, ahead of React's root listeners, so neither `onClick` nor a popover
 * trigger sees it. Disarms on that click, on the next press or key press (a new gesture, never
 * swallowed), or `CLICK_GUARD_EXPIRY_MS` after the release when no click came. Returns the
 * disarm function; calling it more than once is harmless.
 */
export function armClickGuard(doc: Document): () => void {
  let expiry: ReturnType<typeof setTimeout> | undefined

  function swallow(e: Event): void {
    e.preventDefault()
    e.stopPropagation()
    disarm()
  }

  function expireSoon(): void {
    expiry ??= setTimeout(disarm, CLICK_GUARD_EXPIRY_MS)
  }

  function disarm(): void {
    clearTimeout(expiry)
    doc.removeEventListener('click', swallow, true)
    doc.removeEventListener('pointerdown', disarm, true)
    doc.removeEventListener('keydown', disarm, true)
    doc.removeEventListener('pointerup', expireSoon, true)
    doc.removeEventListener('pointercancel', expireSoon, true)
  }

  doc.addEventListener('click', swallow, true)
  doc.addEventListener('pointerdown', disarm, true)
  doc.addEventListener('keydown', disarm, true)
  doc.addEventListener('pointerup', expireSoon, true)
  doc.addEventListener('pointercancel', expireSoon, true)
  return disarm
}
