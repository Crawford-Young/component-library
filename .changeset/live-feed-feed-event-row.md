---
'@crawfordyoung/ui': minor
---

Add `LiveFeed` and `FeedEventRow` (#191, for edge-deck#2), and `ListRow` `size="touch"`.

- `LiveFeed`: a scrolling `role="log"` of live items, newest at the bottom. It follows new items with an instant jump while the viewer is at the end; scrolling up stops following and shows a "Back to live" pill (`backToLiveLabel`, `size="touch"` for a 96px target) that scrolls back (smoothly, or instantly under `prefers-reduced-motion`), resumes following and focuses the log. `onFollowChange`, `threshold`, `viewportClassName`; `aria-label` / `aria-labelledby` name the log.
- `FeedEventRow`: kind `icon`, `name`, `detail` and a relative age from `timestamp` (`Date` or ISO string) in a `<time dateTime>`, refreshed every second from one shared clock. The age is filled in on the client only, so server renders are stable. Built on `ListRow` (`size`, `action`, `asChild`).
- `ListRow` `size="touch"`: 96px main hit area, larger type, 32px leading icons.
