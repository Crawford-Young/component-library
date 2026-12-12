import * as React from 'react'

/**
 * Internal (#350, not exported from the barrel): the minutes `WeekCalendarView` draws of an event
 * clipped by a fixed window. A chip lays out by it instead of the event's full duration. Null
 * outside a clipped chip.
 */
export const ChipDrawnMinutesContext = React.createContext<number | null>(null)
