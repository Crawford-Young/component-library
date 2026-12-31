---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` faults, and a correction to the 0.63.0 notes:

- Spring-forward night: a new event whose start or end falls in the skipped hour keeps the length you dragged. 0.63.0 said every create across the skipped hour keeps its length; that was wrong. A range whose start and end both exist keeps those two clock times, so where clocks jump from 2:00 to 3:00, 1:00 AM to 4:00 AM is two real hours that night. A range moved out of the skipped hour late in the day can end after midnight.
- Touch holds (move, resize, create) keep working after a right-click on a laptop with a touch screen. Before, they could stop until the next ordinary mouse click.
- A press of any button but the main one (right, middle, a pen's side button) no longer starts a create, a move or a resize.
