import * as React from 'react'

/** The whole event a middle-day continuation belongs to (#427): its own start and end instants. */
export interface ChipContinuation {
  readonly start: string
  readonly end: string
}

/**
 * Internal (#381, not exported from the barrel): set on the chip `WeekCalendarView` draws for a
 * multi-day event's middle day, which runs local midnight to midnight, to the whole event's range;
 * null on every other chip. The chip then says it continues all day instead of a
 * midnight-to-midnight range, and its popover gives the whole event's range (#427).
 */
export const ChipContinuesAllDayContext = React.createContext<ChipContinuation | null>(null)
