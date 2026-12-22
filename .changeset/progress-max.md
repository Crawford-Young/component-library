---
'@crawfordyoung/ui': patch
---

`Progress` draws its bar against `max`. It assumed 100, so `value={3} max={4}` showed 3% instead of 75%. The bar also stays inside its track when `value` is out of range.
