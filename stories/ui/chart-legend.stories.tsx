import type { Meta, StoryObj } from '@storybook/react'
import { ChartLegend } from '@/components/ui/chart-parts'

const meta: Meta<typeof ChartLegend> = {
  title: 'Display/ChartLegend',
  component: ChartLegend,
  tags: ['autodocs'],
  args: {
    items: [
      { key: 'a', label: 'Opus', swatch: 'bg-chart-1' },
      { key: 'b', label: 'Sonnet', swatch: 'bg-chart-2' },
      { key: 'c', label: 'Haiku', swatch: 'bg-chart-3' },
    ],
  },
}

export default meta
type Story = StoryObj<typeof ChartLegend>

export const Default: Story = {}
