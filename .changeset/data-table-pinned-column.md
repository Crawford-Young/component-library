---
'@crawfordyoung/ui': minor
---

`DataTable` columns take `meta: { pinned: 'left' }` to keep the first column in place while the table scrolls sideways, with an opaque background and a divider, tree expander and level text included. `meta: { className }` adds classes, such as a width, to a column's header and body cells. The new `DataTableColumnMeta` type describes both. Existing tables are unchanged.
