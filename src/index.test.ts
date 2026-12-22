import { describe, expect, it } from 'vitest'
import * as lib from './index'

describe('public barrel', () => {
  it('exports FilterChip and ChartLegend', () => {
    // Both are forwardRef components, i.e. render-able exotic objects.
    expect(lib.FilterChip).toBeTruthy()
    expect(lib.ChartLegend).toBeTruthy()
    expect(lib.FilterChip.displayName).toBe('FilterChip')
    expect(lib.ChartLegend.displayName).toBe('ChartLegend')
  })

  it('exports ThemeToggle, ChoiceCard and EmptyPanel (#649)', () => {
    expect(lib.ThemeToggle.displayName).toBe('ThemeToggle')
    expect(lib.ChoiceCard.displayName).toBe('ChoiceCard')
    expect(lib.EmptyPanel.displayName).toBe('EmptyPanel')
    expect('EmptyLayout' in lib).toBe(false)
  })

  it('does not leak chart-parts internals', () => {
    for (const internal of [
      'ChartTooltipCard',
      'ChartSrTable',
      'seriesColor',
      'swatchClass',
      'TICK_STYLE',
      'identity',
      'ChartLegendList',
      'tokenOf',
    ]) {
      expect(internal in lib).toBe(false)
    }
  })
})
