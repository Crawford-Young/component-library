import * as React from 'react'
import {
  getCoreRowModel,
  getExpandedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  flexRender,
  type ColumnDef,
  type ExpandedState,
  type OnChangeFn,
  type PaginationState,
  type Row,
  type SortingState,
} from '@tanstack/react-table'
import { ChevronsUpDown, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NativeSelect } from '@/components/ui/native-select'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { FOCUS_OUTLINE } from '@/lib/focus'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { PaginationControl } from '@/components/ui/pagination-control'

export type { ColumnDef } from '@tanstack/react-table'

/**
 * What `DataTable` reads from a column def's `meta` (#217), e.g.
 * `meta: { pinned: 'left', className: 'w-64' }`. If your app augments TanStack's `ColumnMeta`,
 * extend this interface there (`interface ColumnMeta<…> extends DataTableColumnMeta`).
 */
export interface DataTableColumnMeta {
  /**
   * Keeps the column in place while the table scrolls sideways. Only the first column can pin;
   * the flag is ignored on any other column. Its cells are opaque: inside a panel of your own
   * whose background is not the page's, set `--panel-surface` on it (`[--panel-surface:var(--muted)]`),
   * and where you put `bg-background` on or inside one of the library's panels set it back to `var(--background)`.
   */
  readonly pinned?: 'left'
  /** `right` for numbers: header (sort button included) and cells align right, digits tabular. */
  readonly align?: 'right'
  /** Classes for the column's header and every body cell, e.g. a width (`w-64`, `min-w-40`). */
  readonly className?: string
}

// A 24px button whose margins keep its 16px icon on the cell's text edge. To a finger it is 44px
// and the icon sits 4px further in:
// the row is tall enough to hold that, it starts 2px inside the cell so the scroll frame does not
// clip its focus ring, and the label moves right (the leaf spacer matches) so it is not covered.
const EXPANDER =
  '-m-1 mr-0 inline-flex size-6 items-center justify-center align-middle [@media(pointer:coarse)]:-my-3 [@media(pointer:coarse)]:-ml-2.5 [@media(pointer:coarse)]:mr-1 [@media(pointer:coarse)]:size-11'

/**
 * Pinned cells need an opaque background to cover what scrolls under them, so each of the row's
 * looks is repeated here over the surface the table sits on: `--panel-surface`, which `Card`,
 * `EmptyPanel`, `HeroCard`, `ChatPanel`, `Dialog`, `AlertDialog`, `Sheet`, `Popover` and
 * `HoverCard` set, else the page background. Hover mixes half `surface-raised` in, the opaque
 * equal of the row's `surface-raised/50`. The divider is an inset shadow, not `border-r`: in a
 * border-collapse table a sticky cell's border stays behind when it scrolls. A selected row draws
 * it stronger, since the dark theme's `--border` equals the selected fill.
 */
const PINNED = [
  'sticky left-0 shadow-[inset_-1px_0_0_rgb(var(--border))] transition-colors duration-150',
  'bg-[rgb(var(--panel-surface,var(--background)))]',
  '[@media(hover:hover)]:[tr:hover>&]:bg-[color-mix(in_srgb,rgb(var(--surface-raised)),rgb(var(--panel-surface,var(--background))))]',
  '[tr[data-state=selected]>&]:bg-surface-raised',
  '[tr[data-state=selected]>&]:shadow-[inset_-1px_0_0_rgb(var(--muted-foreground)/0.5)]',
  // In forced colours the cell covers the row's selected line, so it draws its own.
  'forced-colors:[tr[data-state=selected]>&]:outline-2 forced-colors:[tr[data-state=selected]>&]:-outline-offset-2 forced-colors:[tr[data-state=selected]>&]:outline-[color:Highlight]',
]

const ALIGN_RIGHT = 'text-right tabular-nums'

/**
 * Keeps keyboard focus from landing under the pinned column (WCAG 2.4.11): when a focused
 * element starts left of the pinned cell's right edge, scroll the frame back by the overlap.
 */
function revealFocusBesidePinned(event: React.FocusEvent<HTMLTableElement>): void {
  const target = event.target
  const pinned = event.currentTarget.querySelector('[data-pinned]')
  // Focus inside any pinned cell (header or body: the expander, a link) is never covered.
  if (pinned === null || target.closest('[data-pinned]') !== null) return
  const overlap = pinned.getBoundingClientRect().right - target.getBoundingClientRect().left
  // `Table` always wraps the <table> in its scroll frame.
  if (overlap > 0) event.currentTarget.parentElement!.scrollLeft -= overlap
}

function columnMeta(meta: unknown): DataTableColumnMeta {
  return (meta ?? {}) as DataTableColumnMeta
}

export interface DataTableProps<TData> {
  columns: ColumnDef<TData>[]
  data: TData[]
  pagination?: boolean | { pageSize?: number; pageSizeOptions?: number[] }
  className?: string
  /** Returns a row's children; enables tree rows, expand toggles and the expand-all control. */
  readonly getSubRows?: (row: TData) => TData[] | undefined
  /**
   * Controlled expanded state (react-table `ExpandedState`). Pair with `onExpandedChange`;
   * without it the tree is read-only (toggles do nothing).
   */
  readonly expanded?: ExpandedState
  /** Called on every expand change, controlled or not. */
  readonly onExpandedChange?: OnChangeFn<ExpandedState>
  /** Initial expanded state when uncontrolled. */
  readonly defaultExpanded?: ExpandedState
  /** Names a row in its toggle: "Expand <label>". Falls back to "row". */
  readonly getRowLabel?: (row: TData) => string
  /**
   * Stable row id (react-table `getRowId`). Without it expanded state is keyed by index, so a
   * live insert shifts it onto the wrong rows. Ids must be unique across the whole tree, not just
   * among siblings: compose the parent's id (`parent?.id`) into each row's id.
   */
  readonly getRowId?: (originalRow: TData, index: number, parent?: Row<TData>) => string
}

/** Indent per tree level; matches the `6` step of the spacing scale. */
const INDENT_STEP = '1.5rem'
/** Side padding of a cell (`px-3`) that every indent builds on. */
const CELL_PADDING = '0.75rem'

export function DataTable<TData>({
  columns,
  data,
  pagination,
  className,
  getSubRows,
  expanded,
  onExpandedChange,
  defaultExpanded,
  getRowLabel,
  getRowId,
}: DataTableProps<TData>): React.JSX.Element {
  const pageSizeId = React.useId()
  const hasPagination = pagination !== undefined && pagination !== false
  const resolvedPageSize = typeof pagination === 'object' ? (pagination.pageSize ?? 10) : 10
  const pageSizeOptions =
    typeof pagination === 'object' ? (pagination.pageSizeOptions ?? null) : null

  const [sorting, setSorting] = React.useState<SortingState>([])
  const [{ pageIndex, pageSize }, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: resolvedPageSize,
  })

  const [innerExpanded, setInnerExpanded] = React.useState<ExpandedState>(defaultExpanded ?? {})
  const isTree = getSubRows !== undefined

  const handleExpandedChange: OnChangeFn<ExpandedState> = (updater) => {
    if (expanded === undefined) setInnerExpanded(updater)
    onExpandedChange?.(updater)
  }

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack's useReactTable returns unmemoizable functions; React Compiler skips this component by design
  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: {
      sorting,
      ...(isTree ? { expanded: expanded ?? innerExpanded } : {}),
      ...(hasPagination ? { pagination: { pageIndex, pageSize } } : {}),
    },
    onSortingChange: setSorting,
    ...(isTree
      ? {
          getSubRows,
          onExpandedChange: handleExpandedChange,
          getExpandedRowModel: getExpandedRowModel(),
        }
      : {}),
    ...(hasPagination ? { onPaginationChange: setPagination } : {}),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(hasPagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),
  })

  const allExpanded =
    isTree &&
    table
      .getCoreRowModel()
      .flatRows.filter((row) => row.getCanExpand())
      .every((row) => row.getIsExpanded())

  return (
    <div className={cn('space-y-4', className)}>
      {isTree && table.getCanSomeRowsExpand() && (
        <button
          type="button"
          onClick={() => table.toggleAllRowsExpanded(!allExpanded)}
          className={`min-h-6 rounded text-sm text-muted-foreground ${COARSE_TARGET} hover:text-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`}
        >
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      )}
      <Table onFocus={revealFocusBesidePinned}>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header, headerIndex) => {
                const meta = columnMeta(header.column.columnDef.meta)
                const pinned = headerIndex === 0 && meta.pinned === 'left'
                const alignRight = meta.align === 'right'
                const sorted = header.column.getIsSorted()
                const canSort = header.column.getCanSort()
                const content = header.isPlaceholder
                  ? null
                  : flexRender(header.column.columnDef.header, header.getContext())
                return (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    data-pinned={pinned || undefined}
                    className={cn(
                      alignRight && ALIGN_RIGHT,
                      meta.className,
                      pinned && cn(PINNED, 'z-20'),
                    )}
                    aria-sort={
                      canSort
                        ? sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : 'none'
                        : undefined
                    }
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={cn(
                          `flex select-none items-center gap-1 rounded ${COARSE_TARGET} ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
                          // Reversed, so the label is flush with the numbers under it.
                          alignRight && 'ml-auto flex-row-reverse',
                        )}
                      >
                        {content}
                        <span className="text-muted-foreground">
                          {sorted === 'asc' ? (
                            <ChevronUp className="size-3.5" aria-hidden="true" />
                          ) : sorted === 'desc' ? (
                            <ChevronDown className="size-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronsUpDown className="size-3.5 opacity-50" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    ) : (
                      content
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.length > 0 ? (
            table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} data-state={row.getIsSelected() ? 'selected' : undefined}>
                {row.getVisibleCells().map((cell, index) => {
                  const meta = columnMeta(cell.column.columnDef.meta)
                  const pinned = index === 0 && meta.pinned === 'left'
                  return (
                    <TableCell
                      key={cell.id}
                      data-pinned={pinned || undefined}
                      className={cn(
                        meta.align === 'right' && ALIGN_RIGHT,
                        meta.className,
                        pinned && cn(PINNED, 'z-10'),
                      )}
                      style={
                        isTree && index === 0 && row.depth > 0
                          ? { paddingLeft: `calc(${CELL_PADDING} + ${row.depth} * ${INDENT_STEP})` }
                          : undefined
                      }
                    >
                      {isTree && index === 0 && (
                        // Depth is drawn as indent only; this gives it to screen readers
                        // too (#134). aria-level is invalid on role=table rows.
                        <span className="sr-only">{`Level ${row.depth + 1}, `}</span>
                      )}
                      {isTree && index === 0 && !row.getCanExpand() && (
                        <span
                          aria-hidden="true"
                          className="mr-1 inline-block size-4 align-middle [@media(pointer:coarse)]:mr-5.5"
                        />
                      )}
                      {isTree && index === 0 && row.getCanExpand() && (
                        <button
                          type="button"
                          onClick={row.getToggleExpandedHandler()}
                          aria-expanded={row.getIsExpanded()}
                          aria-label={`${row.getIsExpanded() ? 'Collapse' : 'Expand'} ${getRowLabel?.(row.original) ?? 'row'}`}
                          className={`${EXPANDER} rounded text-muted-foreground hover:text-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`}
                        >
                          {row.getIsExpanded() ? (
                            <ChevronDown className="size-4" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="size-4" aria-hidden="true" />
                          )}
                        </button>
                      )}
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={table.getVisibleLeafColumns().length}
                className="h-24 p-0 text-muted-foreground"
              >
                {/* Sticky to the scroll frame's start so the message is never centred
                    across a scroll width wider than the frame (#229). The cell itself is
                    not pinned, so it never meets the pinned column's z-index/background. */}
                <span className="sticky left-0 inline-block px-3">No results.</span>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      {hasPagination && (
        <div className="flex flex-wrap items-center justify-center gap-4">
          {pageSizeOptions && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <label htmlFor={pageSizeId}>Rows per page</label>
              <NativeSelect
                id={pageSizeId}
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  table.setPageSize(Number(e.target.value))
                  table.setPageIndex(0)
                }}
                className={`border-input py-1 pl-2 pr-6 [@media(pointer:coarse)]:min-h-11 text-sm ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`}
              >
                {pageSizeOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}
          {table.getPageCount() > 1 && (
            <PaginationControl
              page={pageIndex + 1}
              totalPages={table.getPageCount()}
              onPageChange={(p) => table.setPageIndex(p - 1)}
              pageSize={pageSize}
              totalItems={table.getPrePaginationRowModel().rows.length}
              // Its own wrapping is for coarse pointers only; large text needs it on any.
              className="flex-wrap justify-center"
            />
          )}
        </div>
      )}
    </div>
  )
}
