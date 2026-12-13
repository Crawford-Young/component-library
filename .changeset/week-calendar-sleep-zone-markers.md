---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` with `fixedWindow`: events wholly outside the window, which are not drawn on the grid, are now reachable. Each day with such events gets a marker above the grid (before the window) or below it (after), reading "N while asleep" where that side is sleep (outside the `dayWindows` union, or where the sleep band reaches the edge) and "N outside hours" otherwise. The marker is a button named by the count, the edge and the day ("2 events while asleep before 7am on Monday 4"); it opens a list of those events as chips with the same popover actions as on the grid (edit, delete, lock, complete). In a narrow column the marker shows the icon and the count. Deleting a listed event keeps focus in the list, and deleting the day's last one moves focus to the day header. No new props.
