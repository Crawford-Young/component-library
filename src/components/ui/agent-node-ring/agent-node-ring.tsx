import * as React from 'react'
import { cva } from 'class-variance-authority'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { contextGaugeTone, type ContextGaugeTone } from '../context-gauge'
import { StatusDot } from '../status-dot'
import type { AgentNodeState } from '../agent-node-card'

export type AgentNodeRingSize = 'root' | 'default' | 'dense'

const DEFAULT_LABEL: Record<AgentNodeState, string> = {
  working: 'working',
  'needs-you': 'needs you',
  idle: 'idle',
  done: 'done',
}

// Round nodes show focus as a ring (box-shadow). A dense dot cannot: its needs-you halo is
// already a box-shadow ring, and `focus-visible:ring-ring` would replace it (#159). Dense dots
// show focus as an outline instead (see denseEmphasis), so the halo survives focus.
export const agentNodeRingVariants = cva('relative', {
  variants: {
    size: {
      root: `inline-flex flex-col items-center gap-2 text-center ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
      default: `inline-flex flex-col items-center gap-2 text-center ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
      dense: 'inline-block size-3 shrink-0 rounded-full',
    },
  },
})

// Dense halo / selection live on the button itself; round nodes carry them on the disc.
const denseEmphasis = cva('', {
  variants: {
    state: {
      working: '',
      'needs-you': 'ring-[length:var(--agent-node-halo,2px)] ring-warning/50',
      idle: '',
      done: '',
    },
    selected: {
      // Selection is already an outline, so focus pushes it out a step rather than recolouring it.
      true: 'outline-2 outline-offset-2 outline-accent focus-visible:outline-offset-4',
      false: 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    },
  },
})

// The dot is smaller than a target, so an interactive one answers to an invisible square around it:
// 24px, or 44px to a finger. The layout box stays the dot, but a scroll container needs padding to
// fit the square (6px, or 16px to a finger) or it scrolls. Whole squares need dots 24px (44px) apart
// centre to centre; closer, squares overlap and the later dot wins the overlap, but the raised dot
// (DENSE_DOT) always answers for itself.
const DENSE_HIT_AREA =
  "before:absolute before:left-1/2 before:top-1/2 before:size-6 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[''] [@media(pointer:coarse)]:before:size-11"
const DENSE_DOT = 'relative z-[1]'

const discVariants = cva('relative flex shrink-0 items-center justify-center rounded-full', {
  variants: {
    size: { root: 'size-[120px]', default: 'size-24' },
    state: {
      working: '',
      'needs-you':
        'outline-[length:var(--agent-node-halo,2px)] outline-offset-[var(--agent-node-halo,2px)] outline-warning',
      idle: '',
      done: '',
    },
    // Forced colours drop the ring: a border in its place, on `::after` since the disc's own outline
    // is the needs-you halo.
    selected: {
      true: "ring-2 ring-accent forced-colors:after:absolute forced-colors:after:-inset-0.5 forced-colors:after:rounded-full forced-colors:after:border-2 forced-colors:after:border-[color:Highlight] forced-colors:after:content-['']",
      false: '',
    },
  },
})

const stateTextVariants = cva('', {
  variants: {
    state: {
      working: 'text-foreground dark:text-success',
      'needs-you': 'text-foreground dark:text-warning',
      idle: 'text-muted-foreground',
      done: 'text-muted-foreground',
    },
  },
})

const TONE_STROKE: Record<ContextGaugeTone, string> = {
  ok: 'stroke-success',
  warn: 'stroke-warning',
  danger: 'stroke-destructive',
}

export interface AgentNodeRingBaseProps {
  /** Role label, e.g. "implementer". */
  readonly name: React.ReactNode
  readonly state?: AgentNodeState
  /** Overrides the default state label ("working", "needs you", "idle", "done"). */
  readonly stateLabel?: React.ReactNode
  /** First part of the detail line, e.g. "strate#62". */
  readonly charge?: React.ReactNode
  /** Last part of the detail line, e.g. "$7.10". */
  readonly cost?: React.ReactNode
  /** Context used 0-100 (clamped; NaN -> 0). Without it the ring is a bare track. */
  readonly context?: number
  readonly nudgeAt?: number
  readonly hardStopAt?: number
  /**
   * A `dense` interactive dot answers to an invisible 24px square around it (44px on coarse
   * pointers) that takes no layout space. Keep dots that far apart, centre to centre, for whole
   * targets; closer, the squares overlap and each drawn dot still answers for itself. The square is
   * in flow px, so it shrinks with a zoomed-out canvas.
   */
  readonly size?: AgentNodeRingSize
  /**
   * Draws the selection ring. On the interactive node it is also `aria-pressed`; a static node
   * (`interactive={false}`) has no pressed state, so it adds sr-only "selected" text right after
   * the name, round and dense alike.
   */
  readonly selected?: boolean
  /**
   * Needs-you halo width (and gap) in px, default 2. On a zoomable canvas pass
   * `screenPx / zoom` so the halo keeps a visible on-screen width when zoomed out (#219).
   * The gap grows with the width, so the halo keeps its on-screen shape but reaches 2 × width
   * past the disc in flow px; leave room for it beside the label. Non-finite or ≤ 0 values use 2.
   */
  readonly haloWidth?: number
}

/** Default: a focusable `<button>`. */
export interface AgentNodeRingProps
  extends
    AgentNodeRingBaseProps,
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'children' | 'name'> {
  readonly interactive?: true
}

/**
 * `interactive={false}`: the same look on a plain `<div>` for a node with nothing to open. Not
 * focusable and not a button, so button-only props (`onClick`, `disabled`, `tabIndex`, ...) are
 * not accepted. It is a `group` named by `name` (a passed `aria-label` or `aria-labelledby` wins);
 * the name, state, context and detail still read as the element's text.
 */
export interface AgentNodeRingStaticProps
  extends
    AgentNodeRingBaseProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'children' | 'name' | 'tabIndex' | 'onClick'> {
  readonly interactive: false
}

/** Props for `interactive={flag}` with a boolean decided at runtime: what both elements accept. */
export interface AgentNodeRingEitherProps
  extends
    AgentNodeRingBaseProps,
    Omit<
      React.HTMLAttributes<HTMLElement>,
      'children' | 'name' | 'tabIndex' | 'onClick' | keyof AgentNodeRingBaseProps
    > {
  readonly interactive: boolean
}

const Separator = (): React.JSX.Element => <span aria-hidden="true">·</span>

export interface AgentNodeRingComponent {
  // ComponentProps / ComponentRef infer from the LAST overload, so the default button variant
  // stays last: consumer wrappers and Storybook `Meta` then see the button props and ref.
  (props: AgentNodeRingStaticProps & React.RefAttributes<HTMLDivElement>): React.ReactElement | null
  /** A runtime `interactive` flag: only the props both variants accept. */
  (
    props: AgentNodeRingEitherProps & React.RefAttributes<HTMLButtonElement | HTMLDivElement>,
  ): React.ReactElement | null
  (props: AgentNodeRingProps & React.RefAttributes<HTMLButtonElement>): React.ReactElement | null
  displayName?: string
}

export const AgentNodeRing = React.forwardRef<
  HTMLButtonElement | HTMLDivElement,
  AgentNodeRingProps | AgentNodeRingStaticProps
>(function AgentNodeRing(
  {
    name,
    state = 'working',
    stateLabel,
    charge,
    cost,
    context,
    nudgeAt,
    hardStopAt,
    size = 'default',
    selected = false,
    haloWidth,
    interactive = true,
    className,
    style,
    ...props
  },
  ref,
) {
  const nameId = React.useId()
  const label = stateLabel ?? DEFAULT_LABEL[state]
  const clamped =
    context === undefined || Number.isNaN(context) ? 0 : Math.min(100, Math.max(0, context))
  const percent = Math.round(clamped)
  // Both elements share every class and child, so the look is identical; only the element and
  // its button semantics differ. The cast gives JSX one tag type for the two element kinds.
  const Root = (interactive ? 'button' : 'div') as 'button'
  const rootProps = {
    ref: ref as React.Ref<HTMLButtonElement>,
    ...(interactive
      ? { type: 'button' as const, 'aria-pressed': selected }
      : // A group keeps each static node's text a separate unit for assistive tech.
        { role: 'group' }),
    'data-size': size,
    'data-state': state,
    // A non-finite or non-positive width (e.g. 2 / zoom at zoom 0) would erase the halo and
    // leave the state to colour alone, so it falls back to the 2px default.
    style:
      haloWidth === undefined || !Number.isFinite(haloWidth) || haloWidth <= 0
        ? style
        : ({ ...style, '--agent-node-halo': `${haloWidth}px` } as React.CSSProperties),
    // Typed as the button props the shared JSX tag expects; the div variant carries only the
    // HTML attributes both elements accept.
    ...(props as React.ButtonHTMLAttributes<HTMLButtonElement>),
    // After the spread, so an optional `aria-labelledby` forwarded as undefined keeps the name.
    // It outranks aria-label, so it is left off when the consumer passes one.
    ...(!interactive && {
      'aria-labelledby':
        props['aria-labelledby'] ?? (props['aria-label'] === undefined ? nameId : undefined),
    }),
  }

  if (size === 'dense') {
    return (
      <Root
        {...rootProps}
        className={cn(
          agentNodeRingVariants({ size }),
          denseEmphasis({ state, selected }),
          interactive && DENSE_HIT_AREA,
          className,
        )}
      >
        <StatusDot
          data-slot="dot"
          state={state}
          className={cn('size-full', interactive && DENSE_DOT)}
        />
        <span className="sr-only">
          <span id={interactive ? undefined : nameId}>{name}</span>
          {!interactive && selected && ', selected'}, {label}
          {context !== undefined && `, context ${percent}%`}
          {charge !== undefined && <>, {charge}</>}
          {cost !== undefined && <>, {cost}</>}
        </span>
      </Root>
    )
  }

  const tone = contextGaugeTone(clamped, nudgeAt, hardStopAt)
  return (
    <Root {...rootProps} className={cn(agentNodeRingVariants({ size }), className)}>
      <span data-slot="ring" className={discVariants({ size, state, selected })}>
        <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full">
          <circle
            data-slot="ring-track"
            cx={50}
            cy={50}
            r={45}
            fill="none"
            strokeWidth={8}
            className="stroke-surface-raised"
          />
          {context !== undefined && (
            <circle
              data-slot="ring-fill"
              data-tone={tone}
              cx={50}
              cy={50}
              r={45}
              fill="none"
              strokeWidth={8}
              pathLength={100}
              strokeDasharray={`${clamped} 100`}
              transform="rotate(-90 50 50)"
              className={TONE_STROKE[tone]}
            />
          )}
        </svg>
        {context !== undefined && (
          <>
            <span
              role="meter"
              aria-hidden="true"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="absolute inset-0"
            />
            <span
              data-slot="value"
              className="relative font-mono text-xl font-semibold tabular-nums text-foreground"
            >
              {percent}%
            </span>
          </>
        )}
      </span>
      <span
        id={interactive ? undefined : nameId}
        data-slot="name"
        className="text-[22px] font-semibold text-foreground"
      >
        {name}
      </span>
      {!interactive && selected && <span className="sr-only">selected</span>}
      <span
        data-slot="detail"
        className="flex items-center justify-center gap-1.5 text-[18px] text-muted-foreground"
      >
        {charge !== undefined && (
          <>
            <span>{charge}</span>
            <Separator />
          </>
        )}
        <span data-slot="state" className={stateTextVariants({ state })}>
          {label}
        </span>
        {cost !== undefined && (
          <>
            <Separator />
            <span>{cost}</span>
          </>
        )}
      </span>
    </Root>
  )
}) as AgentNodeRingComponent
