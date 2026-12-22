/* src/lib/motion-variants.ts
   Pure Framer Motion variant builders for the motion primitives.
   Reveal = scroll choreography Layer 1; stagger items = arrival Pattern 5.
   See docs/brand/motion.md §4–5. */

import type { Variants } from 'framer-motion'
import { MS_PER_SECOND } from './minutes'
import { EASE, MOTION, STAGGER } from './motion'

const REVEAL_RISE_PX = 16
const ITEM_RISE_PX = 8

/** Reduced motion: both ends are the final state, so nothing moves, fades or waits. */
const STATIC_VARIANTS: Variants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0, transition: { duration: 0 } },
}

export function getRevealVariants(reducedMotion: boolean, delayMs = 0): Variants {
  if (reducedMotion) return STATIC_VARIANTS
  return {
    hidden: { opacity: 0, y: REVEAL_RISE_PX },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: MOTION.slow / MS_PER_SECOND,
        delay: delayMs / MS_PER_SECOND,
        ease: [...EASE.out],
      },
    },
  }
}

export function getStaggerDelayMs(index: number, stepMs: number = STAGGER.cardMs): number {
  return Math.min(index, STAGGER.capItems) * stepMs
}

export function getStaggerItemVariants(reducedMotion: boolean): Variants {
  if (reducedMotion) return STATIC_VARIANTS
  return {
    hidden: { opacity: 0, y: ITEM_RISE_PX },
    visible: (delayMs: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        duration: MOTION.slow / MS_PER_SECOND,
        delay: delayMs / MS_PER_SECOND,
        ease: [...EASE.out],
      },
    }),
  }
}
