'use client'
import * as React from 'react'
import { EASE_CSS, MOTION } from '@/lib/motion'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'
import { cn } from '@/lib/utils'

const SIZE_PX = { xs: 12, sm: 16, md: 24, lg: 32 } as const
const TRACE_SEGMENT = '25 75' // 25% of normalized path length
const RESOLVED_SEGMENT = '100 0' // full ring, no gap — the settled state
const STROKE_WIDTH: Record<keyof typeof SIZE_PX, number> = { xs: 0, sm: 1.5, md: 2, lg: 2 }
const DEFAULT_APPEAR_DELAY_MS = 150 // MOTION.fast — suppress the flash on sub-threshold waits

/** True once `delayMs` has elapsed since the gate became active; false while waiting or inactive. */
function useAppeared(active: boolean, delayMs: number): boolean {
  const [elapsed, setElapsed] = React.useState(false)
  // A new wait (gate toggled or delay changed) restarts the clock: reset during render, not in an effect.
  const [wait, setWait] = React.useState({ active, delayMs })
  if (wait.active !== active || wait.delayMs !== delayMs) {
    setWait({ active, delayMs })
    setElapsed(false)
  }
  React.useEffect(() => {
    if (!active || delayMs <= 0) return
    const t = setTimeout(() => setElapsed(true), delayMs)
    return () => clearTimeout(t)
  }, [active, delayMs])
  return active && (delayMs <= 0 || elapsed)
}

type ResolvePhase = 'idle' | 'expanding' | 'settled' | 'departing' | 'done'

/** Resolve gesture: expand → settle → depart, MOTION.base each (≈750ms).
    Latches on the first resolved=true seen while pending; resolved before
    the appearance threshold completes immediately (nothing ever renders);
    resolved while not pending is a no-op. One-way — flip-back is ignored. */
function useResolvePhase(
  pending: boolean,
  appeared: boolean,
  resolved: boolean,
  reduced: boolean,
  onResolveComplete?: () => void,
): ResolvePhase {
  const [phase, setPhase] = React.useState<ResolvePhase>('idle')
  const completed = React.useRef(false)
  const cb = React.useRef(onResolveComplete)
  React.useEffect(() => {
    cb.current = onResolveComplete
  })

  // Latch on the first resolved=true seen while pending (derived during render, not in an effect).
  if (resolved && pending && phase === 'idle') {
    setPhase(!appeared ? 'done' : reduced ? 'settled' : 'expanding')
  }

  React.useEffect(() => {
    if (phase === 'expanding' || phase === 'settled' || phase === 'departing') {
      const next: Record<string, ResolvePhase> = {
        expanding: 'settled',
        settled: 'departing',
        departing: 'done',
      }
      const t = setTimeout(() => setPhase(next[phase]), MOTION.base)
      return () => clearTimeout(t)
    }
    if (phase === 'done' && !completed.current) {
      completed.current = true
      cb.current?.()
    }
  }, [phase])

  return phase
}

export interface BorderTraceProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly size?: keyof typeof SIZE_PX
  readonly shape?: 'square' | 'circle'
  readonly label?: string
  readonly appearDelayMs?: number
  readonly resolved?: boolean
  readonly onResolveComplete?: () => void
}

export function BorderTrace({
  size = 'md',
  shape = 'square',
  label = 'Loading',
  appearDelayMs = DEFAULT_APPEAR_DELAY_MS,
  resolved = false,
  onResolveComplete,
  className,
  ...props
}: BorderTraceProps): React.JSX.Element | null {
  const appeared = useAppeared(true, appearDelayMs)
  const reduced = usePrefersReducedMotion()
  const phase = useResolvePhase(true, appeared, resolved, reduced, onResolveComplete)
  const px = SIZE_PX[size]

  if ((!appeared && phase === 'idle') || phase === 'done') return null

  const resolving = phase !== 'idle'
  const departStyle: React.CSSProperties | undefined =
    phase === 'departing'
      ? { opacity: 0, transition: `opacity ${MOTION.base}ms ${EASE_CSS.exit}` }
      : undefined

  if (size === 'xs') {
    return (
      <span
        role="status"
        aria-label={label}
        className={cn('inline-flex items-center justify-center', className)}
        style={departStyle}
        {...props}
      >
        <span
          data-trace-dot
          className={cn(
            'block h-1.5 w-1.5 rounded-full bg-accent opacity-100',
            !resolving && 'motion-safe:animate-trace-dot',
          )}
        />
      </span>
    )
  }

  const sw = STROKE_WIDTH[size]
  const inset = sw / 2
  const traceProps = {
    pathLength: 100,
    strokeDasharray: TRACE_SEGMENT,
    fill: 'none',
    strokeLinecap: 'round',
  } as const

  // Keep the loop through `expanding` only — its moving head sweeps the
  // growing segment closed; from `settled` on the ring is a static full stroke.
  const traceClass = cn(
    'stroke-accent',
    (phase === 'idle' || phase === 'expanding') && 'motion-safe:animate-trace',
    'motion-reduce:[stroke-dasharray:none]',
  )
  const resolveStyle: React.CSSProperties | undefined = resolving
    ? {
        strokeDasharray: RESOLVED_SEGMENT,
        transition: `stroke-dasharray ${MOTION.base}ms ${EASE_CSS.out}`,
      }
    : undefined

  return (
    <span
      role="status"
      aria-label={label}
      className={cn('inline-block', className)}
      style={departStyle}
      {...props}
    >
      <svg width={px} height={px} aria-hidden="true">
        {shape === 'square' ? (
          <>
            <rect
              x={inset}
              y={inset}
              width={px - sw}
              height={px - sw}
              rx={4}
              fill="none"
              className="stroke-border"
              strokeWidth={sw}
            />
            <rect
              x={inset}
              y={inset}
              width={px - sw}
              height={px - sw}
              rx={4}
              {...traceProps}
              className={traceClass}
              style={resolveStyle}
              strokeWidth={sw}
            />
          </>
        ) : (
          <>
            <circle
              cx={px / 2}
              cy={px / 2}
              r={px / 2 - inset}
              fill="none"
              className="stroke-border"
              strokeWidth={sw}
            />
            <circle
              cx={px / 2}
              cy={px / 2}
              r={px / 2 - inset}
              {...traceProps}
              className={traceClass}
              style={resolveStyle}
              strokeWidth={sw}
            />
          </>
        )}
      </svg>
    </span>
  )
}

export interface TraceBorderProps {
  readonly active: boolean
  readonly shape?: 'square' | 'circle'
  readonly label?: string
  readonly appearDelayMs?: number
  readonly resolved?: boolean
  readonly onResolveComplete?: () => void
  readonly children: React.ReactNode
}

const WRAPPER_STROKE = 2

export function TraceBorder({
  active,
  shape = 'square',
  label = 'Loading',
  appearDelayMs = DEFAULT_APPEAR_DELAY_MS,
  resolved = false,
  onResolveComplete,
  children,
}: TraceBorderProps): React.JSX.Element {
  const appeared = useAppeared(active, appearDelayMs)
  const reduced = usePrefersReducedMotion()
  const phase = useResolvePhase(active, appeared, resolved, reduced, onResolveComplete)

  const showTrace = active && phase !== 'done' && (appeared || phase !== 'idle')
  const resolving = phase !== 'idle'

  // Keep the loop through `expanding` only — its moving head sweeps the growing
  // segment closed; from `settled` on the ring is a static full stroke.
  const traceClass = cn(
    'stroke-accent',
    (phase === 'idle' || phase === 'expanding') && 'motion-safe:animate-trace',
    'motion-reduce:[stroke-dasharray:none]',
  )
  const resolveStyle: React.CSSProperties | undefined = resolving
    ? {
        strokeDasharray: RESOLVED_SEGMENT,
        transition: `stroke-dasharray ${MOTION.base}ms ${EASE_CSS.out}`,
      }
    : undefined
  // Departure fades the overlay only — the wrapped children never fade.
  const departStyle: React.CSSProperties | undefined =
    phase === 'departing'
      ? { opacity: 0, transition: `opacity ${MOTION.base}ms ${EASE_CSS.exit}` }
      : undefined

  return (
    <span className="relative inline-block [&>*]:align-top">
      {children}
      {showTrace ? (
        <>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            style={departStyle}
          >
            {shape === 'square' ? (
              <rect
                x={0}
                y={0}
                width="100%"
                height="100%"
                rx={8}
                pathLength={100}
                strokeDasharray={TRACE_SEGMENT}
                fill="none"
                strokeLinecap="round"
                className={traceClass}
                style={resolveStyle}
                strokeWidth={WRAPPER_STROKE}
              />
            ) : (
              <circle
                cx="50%"
                cy="50%"
                r="50%"
                pathLength={100}
                strokeDasharray={TRACE_SEGMENT}
                fill="none"
                strokeLinecap="round"
                className={traceClass}
                style={resolveStyle}
                strokeWidth={WRAPPER_STROKE}
              />
            )}
          </svg>
          <span role="status" aria-live="polite" className="sr-only">
            {label}
          </span>
        </>
      ) : null}
    </span>
  )
}
