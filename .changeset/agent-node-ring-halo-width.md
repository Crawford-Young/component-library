---
'@crawfordyoung/ui': minor
---

`AgentNodeRing` takes `haloWidth`, the needs-you halo's width and gap in px (default 2, unchanged). On a zoomable canvas, pass `screenPx / zoom` to keep the halo visible when zoomed out. At 1/3 zoom, `haloWidth={6}` keeps it 2px on screen where the default shrinks to about 0.7px. It applies to the `root`, `default` and dense sizes; the dense focus outline is unaffected.
