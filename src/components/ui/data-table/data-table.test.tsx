import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { type ColumnDef, DataTable } from './data-table'

interface Person {
  name: string
  age: number
  role: string
}

const columns: ColumnDef<Person>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'age', header: 'Age' },
  { accessorKey: 'role', header: 'Role' },
]

const data: Person[] = [
  { name: 'Alice', age: 30, role: 'Engineer' },
  { name: 'Bob', age: 25, role: 'Designer' },
  { name: 'Carol', age: 35, role: 'Manager' },
  { name: 'Dave', age: 28, role: 'Engineer' },
  { name: 'Eve', age: 31, role: 'Designer' },
]

describe('DataTable', () => {
  it('renders column headers', () => {
    render(<DataTable columns={columns} data={data} />)
    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(screen.getByText('Age')).toBeInTheDocument()
    expect(screen.getByText('Role')).toBeInTheDocument()
  })

  it('renders all data rows when no pagination', () => {
    render(<DataTable columns={columns} data={data} />)
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('Bob')).toBeInTheDocument()
    expect(screen.getByText('Carol')).toBeInTheDocument()
    expect(screen.getByText('Dave')).toBeInTheDocument()
    expect(screen.getByText('Eve')).toBeInTheDocument()
  })

  it('sorts ascending when column header is clicked once', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} data={data} />)
    await user.click(screen.getByText('Name'))
    const rows = screen.getAllByRole('row').slice(1)
    expect(within(rows[0]).getByText('Alice')).toBeInTheDocument()
    expect(within(rows[4]).getByText('Eve')).toBeInTheDocument()
  })

  it('sorts descending when column header is clicked twice', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} data={data} />)
    await user.click(screen.getByText('Name'))
    await user.click(screen.getByText('Name'))
    const rows = screen.getAllByRole('row').slice(1)
    expect(within(rows[0]).getByText('Eve')).toBeInTheDocument()
    expect(within(rows[4]).getByText('Alice')).toBeInTheDocument()
  })

  it('clears sort when column header is clicked a third time', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} data={data} />)
    await user.click(screen.getByText('Name'))
    await user.click(screen.getByText('Name'))
    await user.click(screen.getByText('Name'))
    const rows = screen.getAllByRole('row').slice(1)
    expect(within(rows[0]).getByText('Alice')).toBeInTheDocument()
  })

  it('shows "No results." when data is empty', () => {
    render(<DataTable columns={columns} data={[]} />)
    expect(screen.getByText('No results.')).toBeInTheDocument()
  })

  it('spans the empty row across the leaf columns of grouped column defs (#229)', () => {
    const grouped: ColumnDef<Person>[] = [
      {
        header: 'Identity',
        columns: [
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'age', header: 'Age' },
        ],
      },
      { header: 'Work', columns: [{ accessorKey: 'role', header: 'Role' }] },
    ]
    render(<DataTable columns={grouped} data={[]} />)
    // 2 top-level groups, 3 leaf columns
    expect(screen.getByText('No results.').closest('td')).toHaveAttribute('colspan', '3')
  })

  it('keeps the empty message in view by sticking it to the scroll frame start (#229)', () => {
    render(<DataTable columns={columns} data={[]} />)
    const message = screen.getByText('No results.')
    expect(message).toHaveClass('sticky', 'left-0')
    expect(message.closest('td')).not.toHaveAttribute('data-pinned')
  })

  it('shows PaginationControl when pagination is true', () => {
    const manyRows: Person[] = Array.from({ length: 25 }, (_, i) => ({
      name: `Person ${i + 1}`,
      age: 20 + i,
      role: 'Engineer',
    }))
    render(<DataTable columns={columns} data={manyRows} pagination />)
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument()
  })

  it('does not show PaginationControl when pagination is false', () => {
    render(<DataTable columns={columns} data={data} />)
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument()
  })

  it('shows only pageSize rows per page when pagination is enabled', () => {
    const manyRows: Person[] = Array.from({ length: 25 }, (_, i) => ({
      name: `Person ${i + 1}`,
      age: 20 + i,
      role: 'Engineer',
    }))
    render(<DataTable columns={columns} data={manyRows} pagination={{ pageSize: 10 }} />)
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(10)
  })

  it('navigates to next page when next button is clicked', async () => {
    const user = userEvent.setup()
    const manyRows: Person[] = Array.from({ length: 25 }, (_, i) => ({
      name: `Person ${i + 1}`,
      age: 20 + i,
      role: 'Engineer',
    }))
    render(<DataTable columns={columns} data={manyRows} pagination={{ pageSize: 10 }} />)
    expect(screen.getByText('Person 1')).toBeInTheDocument()
    expect(screen.queryByText('Person 11')).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Go to next page'))

    expect(screen.queryByText('Person 1')).not.toBeInTheDocument()
    expect(screen.getByText('Person 11')).toBeInTheDocument()
  })

  it('forwards className to the root div', () => {
    const { container } = render(
      <DataTable columns={columns} data={data} className="custom-class" />,
    )
    expect(container.firstChild).toHaveClass('custom-class')
  })

  it('renders page size selector when pageSizeOptions is provided', () => {
    const manyRows: Person[] = Array.from({ length: 25 }, (_, i) => ({
      name: `Person ${i + 1}`,
      age: 20 + i,
      role: 'Engineer',
    }))
    render(
      <DataTable
        columns={columns}
        data={manyRows}
        pagination={{ pageSize: 10, pageSizeOptions: [10, 25, 50] }}
      />,
    )
    expect(screen.getByLabelText('Rows per page')).toBeInTheDocument()
  })

  it('changes page size when selector is changed', async () => {
    const user = userEvent.setup()
    const manyRows: Person[] = Array.from({ length: 50 }, (_, i) => ({
      name: `Person ${i + 1}`,
      age: 20 + i,
      role: 'Engineer',
    }))
    render(
      <DataTable
        columns={columns}
        data={manyRows}
        pagination={{ pageSize: 10, pageSizeOptions: [10, 25, 50] }}
      />,
    )
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(10)
    await user.selectOptions(screen.getByLabelText('Rows per page'), '25')
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(25)
  })

  it('defaults to pageSize 10 when pagination object omits pageSize', () => {
    const manyRows: Person[] = Array.from({ length: 25 }, (_, i) => ({
      name: `Person ${i + 1}`,
      age: 20 + i,
      role: 'Engineer',
    }))
    render(
      <DataTable columns={columns} data={manyRows} pagination={{ pageSizeOptions: [10, 25] }} />,
    )
    expect(screen.getAllByRole('row').slice(1)).toHaveLength(10)
  })

  it('renders null for placeholder header cells in column groups', () => {
    const groupedColumns: ColumnDef<Person>[] = [
      {
        id: 'info',
        header: 'Info',
        columns: [
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'age', header: 'Age' },
        ],
      },
      { accessorKey: 'role', header: 'Role' },
    ]
    render(<DataTable columns={groupedColumns} data={data} />)
    expect(screen.getByText('Info')).toBeInTheDocument()
    expect(screen.getByText('Name')).toBeInTheDocument()
  })

  it('spans a grouped header over its leaf columns (#235)', () => {
    const groupedColumns: ColumnDef<Person>[] = [
      {
        id: 'info',
        header: 'Info',
        columns: [
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'age', header: 'Age' },
        ],
      },
      { accessorKey: 'role', header: 'Role' },
    ]
    render(<DataTable columns={groupedColumns} data={data} />)
    expect(screen.getByRole('columnheader', { name: 'Info' })).toHaveAttribute('colspan', '2')
    expect(screen.getByRole('columnheader', { name: 'Role' })).toHaveAttribute('colspan', '1')
  })

  it('sorts from the keyboard through a header button and reports aria-sort', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} data={data} />)
    const header = screen.getByRole('columnheader', { name: /Name/ })
    expect(header).toHaveAttribute('aria-sort', 'none')
    const button = within(header).getByRole('button')
    button.focus()
    await user.keyboard('{Enter}')
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    await user.keyboard(' ')
    expect(header).toHaveAttribute('aria-sort', 'descending')
  })

  it('gives unsortable columns no button and no aria-sort', () => {
    render(
      <DataTable
        columns={[{ accessorKey: 'name', header: 'Name', enableSorting: false }]}
        data={data}
      />,
    )
    const header = screen.getByRole('columnheader', { name: 'Name' })
    expect(header).not.toHaveAttribute('aria-sort')
    expect(within(header).queryByRole('button')).toBeNull()
  })

  it('assigns unique page-size select IDs across multiple mounted instances', () => {
    const manyRows: Person[] = Array.from({ length: 25 }, (_, i) => ({
      name: `Person ${i + 1}`,
      age: 20 + i,
      role: 'Engineer',
    }))
    const { container } = render(
      <>
        <DataTable
          columns={columns}
          data={manyRows}
          pagination={{ pageSize: 10, pageSizeOptions: [10, 25] }}
        />
        <DataTable
          columns={columns}
          data={manyRows}
          pagination={{ pageSize: 10, pageSizeOptions: [10, 25] }}
        />
      </>,
    )
    const selects = Array.from(container.querySelectorAll('select'))
    const labels = Array.from(container.querySelectorAll('label'))
    expect(selects).toHaveLength(2)
    expect(labels).toHaveLength(2)
    expect(selects[0].id).toBeTruthy()
    expect(selects[1].id).toBeTruthy()
    expect(selects[0].id).not.toBe(selects[1].id)
    expect(labels[0]).toHaveAttribute('for', selects[0].id)
    expect(labels[1]).toHaveAttribute('for', selects[1].id)
  })
})

describe('DataTable coarse-pointer targets', () => {
  it('gives the sort button and the page size select 44px', () => {
    render(
      <DataTable
        columns={[{ accessorKey: 'name', header: 'Name' }]}
        data={[{ name: 'Alice' }]}
        pagination={{ pageSizeOptions: [10, 25] }}
      />,
    )
    expect(screen.getByRole('button', { name: 'Name' })).toHaveClass(...COARSE_TARGET.split(' '))
    // Height only: a `min-width` would let the flex row squeeze the select and clip its value.
    const select = screen.getByRole('combobox', { name: 'Rows per page' })
    expect(select).toHaveClass('[@media(pointer:coarse)]:min-h-11')
    expect(select).not.toHaveClass('[@media(pointer:coarse)]:min-w-11')
  })
})

describe('DataTable pagination row', () => {
  it('wraps, so it stays on a narrow screen', () => {
    render(
      <DataTable
        columns={[{ accessorKey: 'name', header: 'Name' }]}
        data={[{ name: 'a' }, { name: 'b' }]}
        pagination={{ pageSize: 1, pageSizeOptions: [1, 2] }}
      />,
    )
    expect(screen.getByText('Rows per page').parentElement?.parentElement).toHaveClass('flex-wrap')
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveClass(
      'flex-wrap',
      'justify-center',
    )
  })
})
