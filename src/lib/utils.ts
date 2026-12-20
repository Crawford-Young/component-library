import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// The preset's motion scales (src/tailwind/preset.ts), which tailwind-merge does not know: without
// them `cn('duration-base', 'duration-slow')` kept both and the stylesheet's order picked one.
// Literal, not read from the preset, so `cn` never bundles the preset; utils.test.ts keeps the
// lists in step with it.
export const CY_DURATIONS = ['instant', 'fast', 'base', 'slow', 'hero'] as const
export const CY_EASINGS = ['out', 'in-out', 'exit'] as const
export const CY_ANIMATIONS = [
  'draw-check',
  'radio-dot',
  'shimmer',
  'switch-thumb',
  'progress-indeterminate',
  'accordion-down',
  'accordion-up',
  'collapsible-down',
  'collapsible-up',
  'trace',
  'trace-dot',
  'brand-enter',
] as const

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      animate: [...CY_ANIMATIONS],
      ease: [...CY_EASINGS],
    },
    classGroups: {
      duration: [{ duration: [...CY_DURATIONS] }],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
