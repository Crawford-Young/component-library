---
'@crawfordyoung/ui': minor
---

Visible change: `Table` and `DataTable` are denser. A one-line body row is now 48px tall and cells
and header cells have 12px side padding (before: 16px all round in cells). Taller content still
grows the row. To keep the old look, pass `className="p-4"` to `TableCell` and `className="px-4"`
to `TableHead`; in `DataTable`, set `meta: { className: 'px-4 py-4' }` on a column, noting that it
reaches the header cell too and that nested tree rows indent from 12px.
