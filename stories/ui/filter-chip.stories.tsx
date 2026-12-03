import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { FilterChip } from '@/components/ui/filter-chip'

const meta: Meta<typeof FilterChip> = {
  title: 'Display/FilterChip',
  component: FilterChip,
  tags: ['autodocs'],
  args: { label: 'Active', isSelected: false, onClick: () => undefined },
}

export default meta
type Story = StoryObj<typeof FilterChip>

export const Default: Story = {}

export const Selected: Story = { args: { isSelected: true } }

const FILTERS = ['All', 'Active', 'Done', 'Archived']

function ChipGroup(): React.JSX.Element {
  const [selected, setSelected] = React.useState('All')
  return (
    <div className="flex gap-2">
      {FILTERS.map((f) => (
        <FilterChip key={f} label={f} isSelected={f === selected} onClick={() => setSelected(f)} />
      ))}
    </div>
  )
}

export const Group: Story = { render: () => <ChipGroup /> }
