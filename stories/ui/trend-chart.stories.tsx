import type { Meta, StoryObj } from '@storybook/react'
import { TrendChart } from '@/components/ui/trend-chart'

const series = [
  { key: 'perIssue', label: '$ per closed issue' },
  { key: 'perPr', label: '$ per merged PR' },
]

const data = [
  { week: 'Sep 14', perIssue: null, perPr: null, spend: 39.5 },
  { week: 'Sep 21', perIssue: null, perPr: null, spend: 108.3 },
  { week: 'Sep 28', perIssue: null, perPr: null, spend: 0 },
  { week: 'Oct 5', perIssue: 8.63, perPr: 5.58, spend: 223.8 },
  { week: 'Oct 12', perIssue: 7.58, perPr: 7.58, spend: 218.1 },
]

const meta: Meta<typeof TrendChart> = {
  title: 'Display/TrendChart',
  component: TrendChart,
  tags: ['autodocs'],
  args: {
    data,
    xKey: 'week',
    xLabel: 'Week',
    series,
    format: (v: number) => `$${v.toFixed(2)}`,
    xFormat: (x: string) => `w/c ${x}`,
  },
}

export default meta
type Story = StoryObj<typeof TrendChart>

export const Default: Story = {}

export const WithBackgroundBars: Story = {
  args: {
    background: {
      key: 'spend',
      label: 'Total spend that week',
      format: (v: number) => `$${Math.round(v)}`,
    },
  },
}

/** A target line above every value and a band: the axis extends to show both. */
export const WithReferences: Story = {
  args: {
    references: [
      { label: 'Target per issue', value: 12 },
      { label: 'Usual range', from: 5, to: 7 },
    ],
  },
}

export const WithReferencesAndBackground: Story = {
  args: { ...WithReferences.args, ...WithBackgroundBars.args },
}

/** `yDomain="data"`: the axis fits the values and the target band instead of starting at zero. */
export const NarrowRange: Story = {
  args: {
    data: [
      { week: 'Sep 14', weight: 79 },
      { week: 'Sep 21', weight: 78.4 },
      { week: 'Sep 28', weight: 78.6 },
      { week: 'Oct 5', weight: 77.5 },
      { week: 'Oct 12', weight: 77 },
    ],
    series: [{ key: 'weight', label: 'Body weight' }],
    format: (v: number) => `${v} kg`,
    references: [{ label: 'Goal range', from: 70, to: 75 }],
    yDomain: 'data',
  },
}

export const Empty: Story = {
  args: { data: data.slice(0, 3), emptyMessage: 'No closed issues in this range' },
}

/** Series labels and x values with no spaces break in the legend and in the hover card. */
export const LongLabel: Story = {
  args: {
    data: data.map((row) => ({
      ...row,
      week: `mcp_server_google_calendar_list_events_${row.week}`,
    })),
    series: [
      { key: 'perIssue', label: 'claude_session_'.repeat(16) },
      { key: 'perPr', label: '$ per merged PR' },
    ],
  },
}
