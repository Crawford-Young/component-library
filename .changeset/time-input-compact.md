---
'@crawfordyoung/ui': minor
---

`TimeInput` takes `size="compact"` for a phone column where `sm` (about 241px) and `md` (about 256px) overflow: narrower steppers, number fields and AM/PM pills, about 40px less than `sm`. Buttons stay at least 24px wide and grow to 44px tall on coarse (touch) pointers; the default `sm` and `md` renderings are unchanged (#249). A consumer's own narrow-screen shim can be deleted: pass `size="compact"`. `TimeInputSize` now includes `'compact'`.
