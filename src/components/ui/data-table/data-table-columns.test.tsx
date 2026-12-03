import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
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

const STICKY = ['sticky', 'left-0', 'bg-background', 'shadow-[inset_-1px_0_0_rgb(var(--border))]']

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
    expect(headers()[1]).not.toHaveClass('sticky')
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
