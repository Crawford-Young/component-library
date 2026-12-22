'use client'

/* StaggerReveal — arrival Pattern 5 (docs/brand/motion.md §5).
   Direct children rise 8px + fade in on mount, staggered in reading order,
   delay capped at 5 items. For scroll-triggered reveals use ScrollReveal.
   Static under reduced motion. */

import * as React from 'react'
import { motion } from 'framer-motion'
import { STAGGER } from '@/lib/motion'
import { getStaggerDelayMs, getStaggerItemVariants } from '@/lib/motion-variants'
import { STATIC_REVEAL } from '@/lib/static-reveal'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'
import { cn } from '@/lib/utils'

export interface StaggerRevealProps {
  readonly children: React.ReactNode
  readonly className?: string
  /** Per-item stagger step in ms. */
  readonly staggerMs?: number
}

export const StaggerReveal = React.forwardRef<HTMLDivElement, StaggerRevealProps>(
  ({ children, className, staggerMs = STAGGER.cardMs }, ref) => {
    const reducedMotion = usePrefersReducedMotion()
    return (
      <div ref={ref} className={cn(className)}>
        {React.Children.map(children, (child, index) => (
          <motion.div
            className={STATIC_REVEAL}
            initial="hidden"
            animate="visible"
            variants={getStaggerItemVariants(reducedMotion)}
            custom={getStaggerDelayMs(index, staggerMs)}
          >
            {child}
          </motion.div>
        ))}
      </div>
    )
  },
)
StaggerReveal.displayName = 'StaggerReveal'
