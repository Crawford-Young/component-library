---
'@crawfordyoung/ui': patch
---

Consumers that never render charts no longer ship recharts or react-resizable-panels. The build now emits one chunk per component, and `dist/index.mjs` only re-exports them, so a bundler drops the components a consumer never imports, along with their dependencies. In a Next 16 app importing only `Button`, `Card` and `Badge` through a `'use client'` re-export of the whole package, client JS goes from 493 KB to 186 KB gzip. Nothing to change on the consumer side: the package entry points, types and export names are the same.
