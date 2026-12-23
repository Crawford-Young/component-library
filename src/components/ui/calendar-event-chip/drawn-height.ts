import * as React from 'react'

/**
 * Internal (not exported from the barrel): the height, px, `WeekCalendarView` draws a chip at. A
 * chip lays out by it, so no line of its text is cut through its middle at any `hourHeight`. Null
 * outside the grid: such a chip lays out by its event's duration.
 */
export const ChipDrawnHeightContext = React.createContext<number | null>(null)

// A chip's text sizes are fixed px (10px title, 9px lines under it), so its line boxes are too.
/** The title's line in the stacked layout: 10px text at a 1.5 line height. */
const TITLE_LINE_PX = 15
/** A line under the title: 9px text at a 1.5 line height. */
const DETAIL_LINE_PX = 13.5
/** The one-line layout's row: 10px text at a 1.25 line height. */
const ROW_LINE_PX = 12.5
/**
 * Chip height over font size for text scaled to a chip lower than that row. A browser rounds a
 * font's ascent and descent up to whole px, so small text needs more than the row's 1.25.
 */
const SCALED_LINE_HEIGHT = 1.35
/** How much of a last line's box may be cut: only the empty leading under its letters. */
const LEADING_SLACK_PX = 1
/** The most lines a description shows, as `line-clamp-2`. */
export const MAX_DESCRIPTION_LINES = 2
/** The quick-action buttons are 24px targets: a lower chip would cut them. */
const CLUSTER_MIN_PX = 24

export interface ChipFit {
  /** The title and the time fit on lines of their own. */
  readonly stacked: boolean
  /** Whole lines that fit under the title and `timeLines` lines of time. */
  readonly detailLines: (timeLines: number) => number
  readonly clusterFits: boolean
  /** The one-line row's text size on a chip lower than a 10px line, or null where one fits. */
  readonly scaledText: { readonly fontSize: string; readonly lineHeight: string } | null
}

/** What fits a chip drawn `heightPx` tall. Null where the height is not known. */
export function chipFit(heightPx: number | null): ChipFit | null {
  if (heightPx === null || !Number.isFinite(heightPx) || heightPx <= 0) return null
  const underTitle = heightPx + LEADING_SLACK_PX - TITLE_LINE_PX
  return {
    stacked: underTitle >= DETAIL_LINE_PX,
    detailLines: (timeLines) => Math.floor(underTitle / DETAIL_LINE_PX) - timeLines,
    clusterFits: heightPx >= CLUSTER_MIN_PX,
    scaledText:
      heightPx < ROW_LINE_PX
        ? { fontSize: `${heightPx / SCALED_LINE_HEIGHT}px`, lineHeight: `${heightPx}px` }
        : null,
  }
}
