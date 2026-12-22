import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { type ColumnDef, DataTable, type DataTableColumnMeta } from './data-table'

// #217: a pinned first column (sticky during horizontal scroll) and per-column classes.
// Stickiness itself is layout, so the e2e spec reads it back in a browser; these pin the
// classes and that tree, sort and sr-only parts all land in the pinned cell.

interface Item {
  name: string
  size: number
  children?: Item[]
}

const pinned: DataTableColumnMeta = { pinned: 'left', className: 'min-w-48' }

const columns: ColumnDef<Item>[] = [
  { accessorKey: 'name', header: 'Name', meta: pinned },
  { accessorKey: 'size', header: 'Size', meta: { className: 'w-24 text-right' } },
]

const data: Item[] = [
  { name: 'Alpha', size: 5, children: [{ name: 'Child', size: 3 }] },
  { name: 'Beta', size: 2 },
]

const STICKY = [
  'sticky',
  'left-0',
  // The panel the table sits on (`Card` and the overlays set the variable), page by default.
  'bg-[rgb(var(--panel-surface,var(--background)))]',
  'shadow-[inset_-1px_0_0_rgb(var(--border))]',
  // Opaque equal of the row's `surface-raised/50` over that panel.
  '[@media(hover:hover)]:[tr:hover>&]:bg-[color-mix(in_srgb,rgb(var(--surface-raised)),rgb(var(--panel-surface,var(--background))))]',
  '[tr[data-state=selected]>&]:bg-surface-raised',
  // `--border` equals the selected fill in dark, so the divider needs its own colour there.
  '[tr[data-state=selected]>&]:shadow-[inset_-1px_0_0_rgb(var(--muted-foreground)/0.5)]',
]

const headers = (): HTMLElement[] => screen.getAllByRole('columnheader')
const firstCells = (): HTMLElement[] =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0])

describe('DataTable column meta', () => {
  it('pins the first column header and every first-column cell', () => {
    render(<DataTable columns={columns} data={data} />)
    expect(headers()[0]).toHaveClass(...STICKY, 'z-20')
    firstCells().forEach((cell) => expect(cell).toHaveClass(...STICKY, 'z-10'))
  })

  it('applies a column className to its header and body cells', () => {
    render(<DataTable columns={columns} data={data} />)
    expect(headers()[0]).toHaveClass('min-w-48')
    expect(headers()[1]).toHaveClass('w-24', 'text-right')
    screen
      .getAllByRole('row')
      .slice(1)
      .forEach((r) => expect(within(r).getAllByRole('cell')[1]).toHaveClass('w-24', 'text-right'))
  })

  it('leaves unpinned columns and columns without meta untouched', () => {
    render(
      <DataTable
        columns={[
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'size', header: 'Size' },
        ]}
        data={data}
      />,
    )
    for (const el of [...headers(), ...firstCells()]) expect(el).not.toHaveClass('sticky')
  })

  it('ignores pinned on a column that is not first', () => {
    render(
      <DataTable
        columns={[
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'size', header: 'Size', meta: { pinned: 'left' } },
        ]}
        data={data}
      />,
    )
    expect(headers()[1]).not.toHaveClass('sticky')
    screen
      .getAllByRole('row')
      .slice(1)
      .forEach((r) => expect(within(r).getAllByRole('cell')[1]).not.toHaveClass('sticky'))
  })

  it('keeps the tree expander, sr-only level and content inside the pinned cell', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} data={data} getSubRows={(i) => i.children} />)
    await user.click(screen.getByRole('button', { name: 'Expand all' }))
    const [alpha, child] = firstCells()
    expect(alpha).toHaveClass('sticky')
    expect(within(alpha).getByRole('button', { name: 'Collapse row' })).toBeInTheDocument()
    expect(alpha.querySelector('.sr-only')?.textContent).toBe('Level 1, ')
    expect(child).toHaveClass('sticky')
    expect(child.querySelector('.sr-only')?.textContent).toBe('Level 2, ')
    expect(child.style.paddingLeft).toContain('1.5rem')
  })

  it('keeps the sort button working in a pinned header', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} data={data} />)
    const nameHeader = headers()[0]
    await user.click(within(nameHeader).getByRole('button', { name: /Name/ }))
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(nameHeader).toHaveClass('sticky')
  })

  it('keeps focus order: tree toggle, then sort buttons stay in document order', () => {
    render(<DataTable columns={columns} data={data} getSubRows={(i) => i.children} />)
    const buttons = screen
      .getAllByRole('button')
      .map((b) => b.textContent || b.getAttribute('aria-label'))
    expect(buttons).toEqual(['Expand all', 'Name', 'Size', 'Expand row'])
    for (const b of screen.getAllByRole('button')) expect(b).not.toHaveAttribute('tabindex')
  })
})

describe('DataTable align: right', () => {
  const amounts = (meta: DataTableColumnMeta, enableSorting = true): ColumnDef<Item>[] => [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'size', header: 'Size', meta, enableSorting },
  ]
  const secondCells = (): HTMLElement[] =>
    screen
      .getAllByRole('row')
      .slice(1)
      .map((r) => within(r).getAllByRole('cell')[1])

  it('right-aligns the header and body cells with tabular numbers', () => {
    render(<DataTable columns={amounts({ align: 'right' }, false)} data={data} />)
    for (const el of [headers()[1], ...secondCells()]) {
      expect(el).toHaveClass('text-right', 'tabular-nums')
      expect(el).not.toHaveClass('text-left')
    }
    for (const el of [headers()[0], ...firstCells()]) {
      expect(el).not.toHaveClass('text-right')
      expect(el).not.toHaveClass('tabular-nums')
    }
  })

  it('pushes the sort button to the right edge, its label flush with the numbers', () => {
    render(<DataTable columns={amounts({ align: 'right' })} data={data} />)
    const [name, size] = headers().map((h) => within(h).getByRole('button'))
    expect(size).toHaveClass('ml-auto', 'flex-row-reverse')
    expect(size.firstChild).toHaveTextContent('Size')
    expect(name).not.toHaveClass('ml-auto')
    expect(name).not.toHaveClass('flex-row-reverse')
  })

  it('lets className win over the alignment', () => {
    render(
      <DataTable columns={amounts({ align: 'right', className: 'text-center' })} data={data} />,
    )
    expect(headers()[1]).toHaveClass('text-center', 'tabular-nums')
    expect(headers()[1]).not.toHaveClass('text-right')
  })
})

describe('DataTable selected rows', () => {
  it('marks a row selected through react-table with data-state, and clears it', async () => {
    const user = userEvent.setup()
    render(
      <DataTable
        columns={[
          {
            id: 'select',
            header: 'Pick',
            enableSorting: false,
            meta: { pinned: 'left' },
            cell: ({ row }) => (
              <input
                type="checkbox"
                aria-label={`Select ${row.original.name}`}
                checked={row.getIsSelected()}
                onChange={row.getToggleSelectedHandler()}
              />
            ),
          },
          { accessorKey: 'name', header: 'Name' },
        ]}
        data={data}
      />,
    )
    const [, alpha, beta] = screen.getAllByRole('row')
    expect(alpha).not.toHaveAttribute('data-state')
    await user.click(screen.getByRole('checkbox', { name: 'Select Alpha' }))
    expect(alpha).toHaveAttribute('data-state', 'selected')
    expect(beta).not.toHaveAttribute('data-state')
    await user.click(screen.getByRole('checkbox', { name: 'Select Alpha' }))
    expect(alpha).not.toHaveAttribute('data-state')
  })
})

describe('DataTable pinned column keeps focus visible (#217, WCAG 2.4.11)', () => {
  const PINNED_RIGHT = 240

  afterEach(() => vi.restoreAllMocks())

  function mockRects(focusedLeft: number): void {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const left = this.hasAttribute('data-pinned') ? 0 : focusedLeft
      const right = this.hasAttribute('data-pinned') ? PINNED_RIGHT : focusedLeft + 60
      return {
        left,
        right,
        x: left,
        y: 0,
        top: 0,
        bottom: 0,
        width: right - left,
        height: 0,
      } as DOMRect
    })
  }

  function frameOf(): HTMLElement {
    return screen.getByRole('table').parentElement!
  }

  it('scrolls back when focus lands under the pinned column', () => {
    render(<DataTable columns={columns} data={data} />)
    const frame = frameOf()
    frame.scrollLeft = 320
    mockRects(96)
    within(headers()[1]).getByRole('button').focus()
    expect(frame.scrollLeft).toBe(320 - (PINNED_RIGHT - 96))
  })

  it('leaves the scroll alone when focus is already clear of the pinned column', () => {
    render(<DataTable columns={columns} data={data} />)
    const frame = frameOf()
    frame.scrollLeft = 320
    mockRects(300)
    within(headers()[1]).getByRole('button').focus()
    expect(frame.scrollLeft).toBe(320)
  })

  it('leaves the scroll alone when focus is inside the pinned column', () => {
    render(<DataTable columns={columns} data={data} />)
    const frame = frameOf()
    frame.scrollLeft = 320
    mockRects(0)
    within(headers()[0]).getByRole('button').focus()
    expect(frame.scrollLeft).toBe(320)
  })

  it('leaves the scroll alone when focus is on the tree expander in a pinned body cell', () => {
    render(<DataTable columns={columns} data={data} getSubRows={(i) => i.children} />)
    const frame = frameOf()
    frame.scrollLeft = 320
    mockRects(0)
    screen.getByRole('button', { name: 'Expand row' }).focus()
    expect(frame.scrollLeft).toBe(320)
  })

  it('marks every pinned body cell, not only the header', () => {
    render(<DataTable columns={columns} data={data} />)
    firstCells().forEach((cell) => expect(cell).toHaveAttribute('data-pinned', 'true'))
  })

  it('does nothing in a table without a pinned column', () => {
    render(
      <DataTable
        columns={[
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'size', header: 'Size' },
        ]}
        data={data}
      />,
    )
    const frame = frameOf()
    frame.scrollLeft = 320
    mockRects(0)
    within(headers()[1]).getByRole('button').focus()
    expect(frame.scrollLeft).toBe(320)
  })
})
