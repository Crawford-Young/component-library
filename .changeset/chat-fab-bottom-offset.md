---
'@crawfordyoung/ui': minor
---

`ChatFab` takes an optional `bottomOffset` (px number or CSS length) that lifts the fixed button above a sticky bottom bar: its usual 1.5rem gap plus the offset plus `env(safe-area-inset-bottom)`, carried in the `--chat-fab-bottom-offset` custom property. Without the prop the placement is unchanged; ignored for `position="static"`. #251
