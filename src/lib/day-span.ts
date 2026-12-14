// Internal (not in the public barrel): the day-span rule shared by the week and month calendar
// views (#406). Days are the viewer's local calendar days, read through a parsed `Date`'s local
// getters, never from an ISO string's written digits.

/** Local midnight of `d`'s calendar day, read through its local getters. */
export function localDayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/**
 * Local midnight of the last day an event from `start` to `end` touches: the day holding its end
 * minus 1ms, so an exclusive local-midnight end belongs to the day before and a legacy inclusive
 * 23:59:59 end stays on its own day. An end at or before the start keeps the start's day.
 */
export function lastLocalDay(start: Date, end: Date): Date {
  if (end.getTime() <= start.getTime()) return localDayStart(start)
  return localDayStart(new Date(end.getTime() - 1))
}

/** Whether an event from `start` to `end` touches the local day holding `day`. */
export function coversLocalDay(start: Date, end: Date, day: Date): boolean {
  const target = localDayStart(day)
  return target >= localDayStart(start) && target <= lastLocalDay(start, end)
}
