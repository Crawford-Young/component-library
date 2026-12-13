// Internal (not in the public barrel): the wall-clock shift shared by the week and month calendar
// views (#390, #395).

/** Offsetless local wall-clock text, `YYYY-MM-DDTHH:MM[:SS[.sss]]`: no `Z`, no `±HH:MM`. */
const LOCAL_TEXT = /^\d{4}-\d{2}-\d{2}T[\d:.]+$/

/** Year, month index, day, hours, minutes, seconds, milliseconds: `new Date(...)`'s local fields. */
export type WallClockFields = readonly [number, number, number, number, number, number, number]

/**
 * The local wall clock an event time stands for (#390), as `Date` constructor fields.
 *
 * Offsetless local text (what the create form and a lone drag write) is read from its written
 * digits, as `fanOutCreate` steps it (#372): its digits are the viewer's local wall clock by
 * construction, and where that time does not exist (Santiago skips 00:00 on 6 Sep 2026) the
 * parsed `Date` reads 01:00, so its getters would carry 01:00 to every later day. Appending `Z`
 * only lets the UTC getters return those written digits unchanged; no zone is read from them.
 *
 * Any other string carries `Z` or an offset: a real instant whose digits are not the viewer's
 * clock, so it is read through the local getters. Its intent is lost where midnight was skipped
 * (00:00 and a real 01:00 are the same instant there), so it keeps the time it is drawn at; only
 * an all-day event at the first instant of its local day is known to mean that day's 00:00.
 */
export function intendedWallClock(iso: string, allDay: boolean): WallClockFields {
  if (LOCAL_TEXT.test(iso)) {
    const w = new Date(`${iso}Z`)
    return [
      w.getUTCFullYear(),
      w.getUTCMonth(),
      w.getUTCDate(),
      w.getUTCHours(),
      w.getUTCMinutes(),
      w.getUTCSeconds(),
      w.getUTCMilliseconds(),
    ]
  }
  const d = new Date(iso)
  const [y, mo, day] = [d.getFullYear(), d.getMonth(), d.getDate()]
  if (allDay && new Date(y, mo, day).getTime() === d.getTime()) return [y, mo, day, 0, 0, 0, 0]
  return [y, mo, day, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds()]
}

// Shift an event time by whole local days and wall-clock minutes; returns a real instant. A
// target time that does not exist resolves forward, as any local time in a gap does.
export function shiftWallClock(
  iso: string,
  days: number,
  minutes: number,
  allDay: boolean,
): string {
  const [y, mo, d, h, mi, s, ms] = intendedWallClock(iso, allDay)
  return new Date(y, mo, d + days, h, mi + minutes, s, ms).toISOString()
}
