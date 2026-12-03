import type { Meta, StoryObj } from '@storybook/react'
import { ChartLegend } from '@/components/ui/chart-parts'

const meta: Meta<typeof ChartLegend> = {
  title: 'Display/ChartLegend',
  component: ChartLegend,
  tags: ['autodocs'],
  args: {
    items: [
      { key: 'a', label: 'Opus', color: 1 },
      { key: 'b', label: 'Sonnet', color: 2 },
      { key: 'c', label: 'Haiku', color: 3 },
    ],
  },
}

export default meta
type Story = StoryObj<typeof ChartLegend>

export const Default: Story = {}
