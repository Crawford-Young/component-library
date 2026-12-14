// Internal (not in the public barrel): the calendar's minute constants, shared by the week
// calendar's layout and form code so no file keeps its own copy.

export const MINUTES_PER_HOUR = 60
export const HOURS_PER_DAY = 24
export const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR
export const MS_PER_MINUTE = 60_000
export const MS_PER_HOUR = MINUTES_PER_HOUR * MS_PER_MINUTE
export const MS_PER_DAY = HOURS_PER_DAY * MS_PER_HOUR
