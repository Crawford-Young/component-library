import * as React from 'react'

/**
 * Internal (#381, not exported from the barrel): true on the chip `WeekCalendarView` draws for a
 * multi-day event's middle day, which runs local midnight to midnight. The chip then says it
 * continues all day instead of a midnight-to-midnight range.
 */
export const ChipContinuesAllDayContext = React.createContext(false)
