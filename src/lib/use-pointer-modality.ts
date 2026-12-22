import * as React from 'react'

/**
 * True while the last press anywhere was a pointer, not a key. For controls that take focus back
 * from script: a press the control cancelled (Radix Select's) never moves focus, so the browser
 * calls that refocus `:focus-visible` even though only the mouse was used.
 */
export function usePointerModality(): boolean {
  const [pointer, setPointer] = React.useState(false)
  React.useEffect(() => {
    const onPointerDown = (): void => setPointer(true)
    const onKeyDown = (event: KeyboardEvent): void => {
      // A shortcut (copy, switch window) is not keyboard navigation; browsers skip these too.
      if (event.metaKey || event.ctrlKey || event.altKey) return
      setPointer(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [])
  return pointer
}
