import { describe, expect, it } from 'vitest'
import * as lib from './index'

describe('public barrel', () => {
  it('exports FilterChip and ChartLegend', () => {
    expect(typeof lib.FilterChip).toBe('function')
    expect(typeof lib.ChartLegend).toBe('function')
  })

  it('does not leak chart-parts internals', () => {
    for (const internal of ['ChartTooltipCard', 'ChartSrTable', 'seriesColor', 'swatchClass']) {
      expect(internal in lib).toBe(false)
    }
  })
})
