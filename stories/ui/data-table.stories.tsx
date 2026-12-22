import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import type { ExpandedState } from '@tanstack/react-table'
import { DataTable, type ColumnDef } from '@/components/ui/data-table'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'

const meta: Meta<typeof DataTable> = {
  title: 'Data/DataTable',
  component: DataTable,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
}

export default meta
type Story = StoryObj<typeof DataTable>

interface Employee {
  name: string
  department: string
  role: string
  status: 'Active' | 'On Leave' | 'Inactive'
  salary: number
}

const employees: Employee[] = [
  {
    name: 'Alice Johnson',
    department: 'Engineering',
    role: 'Senior Engineer',
    status: 'Active',
    salary: 120000,
  },
  {
    name: 'Bob Smith',
    department: 'Design',
    role: 'Lead Designer',
    status: 'Active',
    salary: 110000,
  },
  {
    name: 'Carol White',
    department: 'Engineering',
    role: 'Staff Engineer',
    status: 'On Leave',
    salary: 140000,
  },
  {
    name: 'Dave Chen',
    department: 'Product',
    role: 'Product Manager',
    status: 'Active',
    salary: 130000,
  },
  {
    name: 'Eve Martinez',
    department: 'Design',
    role: 'UX Designer',
    status: 'Active',
    salary: 95000,
  },
  {
    name: 'Frank Lee',
    department: 'Engineering',
    role: 'Engineer',
    status: 'Inactive',
    salary: 90000,
  },
  {
    name: 'Grace Kim',
    department: 'Marketing',
    role: 'Marketing Lead',
    status: 'Active',
    salary: 100000,
  },
  {
    name: 'Hank Brown',
    department: 'Engineering',
    role: 'Senior Engineer',
    status: 'Active',
    salary: 115000,
  },
  {
    name: 'Iris Davis',
    department: 'Product',
    role: 'Product Designer',
    status: 'On Leave',
    salary: 105000,
  },
  {
    name: 'Jack Wilson',
    department: 'Engineering',
    role: 'Engineer',
    status: 'Active',
    salary: 85000,
  },
  {
    name: 'Karen Taylor',
    department: 'Marketing',
    role: 'Content Writer',
    status: 'Active',
    salary: 75000,
  },
  {
    name: 'Leo Anderson',
    department: 'Design',
    role: 'UI Designer',
    status: 'Active',
    salary: 90000,
  },
]

const statusVariant = {
  Active: 'default',
  'On Leave': 'secondary',
  Inactive: 'destructive',
} as const

const columns: ColumnDef<Employee>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'department', header: 'Department' },
  { accessorKey: 'role', header: 'Role' },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <Badge variant={statusVariant[row.getValue('status') as Employee['status']]}>
        {row.getValue('status')}
      </Badge>
    ),
  },
  {
    accessorKey: 'salary',
    header: 'Salary',
    cell: ({ row }) =>
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(row.getValue('salary')),
  },
]

export const Default: Story = {
  render: () => <DataTable columns={columns} data={employees} />,
}

export const WithPagination: Story = {
  render: () => <DataTable columns={columns} data={employees} pagination />,
}

export const CustomPageSize: Story = {
  render: () => <DataTable columns={columns} data={employees} pagination={{ pageSize: 5 }} />,
}

export const WithPageSizeSelector: Story = {
  render: () => (
    <DataTable
      columns={columns}
      data={employees}
      pagination={{ pageSize: 5, pageSizeOptions: [5, 10, 25] }}
    />
  ),
}

export const Empty: Story = {
  render: () => <DataTable columns={columns} data={[]} />,
}

interface AuditNode {
  name: string
  kind: string
  children?: AuditNode[]
}

const auditTree: AuditNode[] = [
  {
    name: 'strate',
    kind: 'Repo',
    children: [
      {
        name: 'Audit view',
        kind: 'Epic',
        children: [
          {
            name: 'Render the tree',
            kind: 'Issue',
            children: [{ name: 'Add tree rows', kind: 'PR' }],
          },
        ],
      },
    ],
  },
  { name: 'component-library', kind: 'Repo' },
]

const auditColumns: ColumnDef<AuditNode>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'kind', header: 'Kind' },
]

export const TreeRows: Story = {
  render: () => (
    <DataTable
      columns={auditColumns}
      data={auditTree}
      getSubRows={(row: AuditNode) => row.children}
      defaultExpanded={{ '0': true }}
      getRowLabel={(row: AuditNode) => `${row.kind} ${row.name}`}
    />
  ),
}

export const TreeRowsControlled: Story = {
  render: function Render() {
    const [expanded, setExpanded] = React.useState<ExpandedState>({})
    return (
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          Expanded ids: {Object.keys(expanded).join(', ') || 'none'}
        </p>
        <DataTable
          columns={auditColumns}
          data={auditTree}
          getSubRows={(row: AuditNode) => row.children}
          getRowId={(row: AuditNode, _index: number, parent) =>
            parent ? parent.id + '/' + row.name : row.name
          }
          expanded={expanded}
          onExpandedChange={setExpanded}
          getRowLabel={(row: AuditNode) => row.kind + ' ' + row.name}
        />
      </div>
    )
  },
}

interface WideAuditNode {
  readonly name: string
  readonly kind: string
  readonly children?: WideAuditNode[]
  readonly owner: string
  readonly status: string
  readonly opened: string
  readonly updated: string
  readonly cost: string
  readonly tokens: string
}

const wideAuditTree: WideAuditNode[] = [
  {
    name: 'strate',
    kind: 'Repo',
    owner: 'director',
    status: 'Active',
    opened: '2026-11-02',
    updated: '2026-12-03',
    cost: '$41.20',
    tokens: '12.4M',
    children: [
      {
        name: 'Audit view',
        kind: 'Epic',
        owner: 'repo director',
        status: 'In review',
        opened: '2026-11-20',
        updated: '2026-12-02',
        cost: '$9.80',
        tokens: '2.9M',
      },
    ],
  },
  {
    name: 'component-library',
    kind: 'Repo',
    owner: 'director',
    status: 'Active',
    opened: '2026-06-01',
    updated: '2026-12-03',
    cost: '$63.05',
    tokens: '18.7M',
  },
]

const wideAuditColumns: ColumnDef<WideAuditNode>[] = [
  // #217: the Name column stays put while the rest scrolls sideways.
  { accessorKey: 'name', header: 'Name', meta: { pinned: 'left', className: 'min-w-56' } },
  ...(['kind', 'owner', 'status', 'opened', 'updated', 'cost', 'tokens'] as const).map(
    (key): ColumnDef<WideAuditNode> => ({
      accessorKey: key,
      header: key[0].toUpperCase() + key.slice(1),
      meta: { className: 'min-w-40 whitespace-nowrap' },
    }),
  ),
]

/**
 * A wide tree table in a narrow frame. `meta: { pinned: 'left' }` on the first column keeps
 * Name (with its expander and level text) visible while the other columns scroll sideways;
 * `meta.className` sets each column's width.
 */
export const PinnedFirstColumn: Story = {
  render: () => (
    <div className="max-w-xl">
      <DataTable
        columns={wideAuditColumns}
        data={wideAuditTree}
        getSubRows={(row: WideAuditNode) => row.children}
        defaultExpanded={{ '0': true }}
        getRowLabel={(row: WideAuditNode) => `${row.kind} ${row.name}`}
      />
    </div>
  ),
}

/**
 * #229: an empty wide table in a narrow frame. "No results." sticks to the frame's start, so
 * it is readable without scrolling sideways, with the first column pinned or not.
 */
export const EmptyWide: Story = {
  render: () => (
    <div className="max-w-xl">
      <DataTable columns={wideAuditColumns} data={[]} />
    </div>
  ),
}

/** The same empty table without a pinned first column. */
export const EmptyWideUnpinned: Story = {
  render: () => (
    <div className="max-w-xl">
      <DataTable
        columns={wideAuditColumns.map((column) => ({ ...column, meta: { className: 'min-w-40' } }))}
        data={[]}
      />
    </div>
  ),
}

/** `meta: { align: 'right' }` on number columns: header, sort button and cells line up right. */
export const RightAligned: Story = {
  render: () => (
    <div className="max-w-xl">
      <DataTable
        columns={[
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'department', header: 'Department', enableSorting: false },
          {
            accessorKey: 'salary',
            header: 'Salary',
            meta: { align: 'right' },
            cell: ({ getValue }) => getValue<number>().toLocaleString('en-US'),
          },
        ]}
        data={employees}
      />
    </div>
  ),
}

/**
 * Inside a `Card` the pinned cells take the card's surface, and follow the row when it is hovered
 * or selected. Selection here is react-table's own (`row.getToggleSelectedHandler()`).
 */
export const PinnedInCard: Story = {
  render: () => (
    <Card className="max-w-xl overflow-hidden">
      <DataTable
        columns={[
          {
            ...wideAuditColumns[0],
            enableSorting: false,
            cell: ({ row }) => (
              <span className="flex items-center gap-2">
                <Checkbox
                  aria-label={`Select ${row.original.name}`}
                  checked={row.getIsSelected()}
                  onCheckedChange={(checked) => row.toggleSelected(checked === true)}
                />
                {row.original.name}
              </span>
            ),
          },
          ...wideAuditColumns.slice(1),
        ]}
        data={wideAuditTree}
      />
    </Card>
  ),
}
