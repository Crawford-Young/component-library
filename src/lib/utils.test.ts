import { describe, expect, it } from 'vitest'
import { cyUIPreset } from '../tailwind/preset'
import { CY_ANIMATIONS, CY_DURATIONS, CY_EASINGS, cn } from './utils'

describe('cn', () => {
  it('merges class names', () => {
    expect(cn('foo', 'bar')).toBe('foo bar')
  })

  it('ignores falsy values', () => {
    expect(cn('foo', false, undefined, null, 'bar')).toBe('foo bar')
  })

  it('resolves Tailwind conflicts (last wins)', () => {
    expect(cn('p-4', 'p-2')).toBe('p-2')
  })

  it('handles conditional classes', () => {
    expect(cn('base', { active: true, inactive: false })).toBe('base active')
  })
})

describe('cn — the preset’s own class names', () => {
  it.each([
    // Token colours: `text-*-text` is a colour, so it replaces a colour and keeps a font size.
    [['text-muted-foreground', 'text-success-text'], 'text-success-text'],
    [['text-sm', 'text-success-text'], 'text-sm text-success-text'],
    [['text-destructive-text', 'text-foreground'], 'text-foreground'],
    [['bg-muted', 'bg-chart-1'], 'bg-chart-1'],
    [['bg-chart-2', 'bg-chart-5/50'], 'bg-chart-5/50'],
    [['bg-surface-raised', 'bg-item-hover'], 'bg-item-hover'],
    // Radius keys and Tailwind 4's shadow / blur scale.
    [['rounded', 'rounded-sm'], 'rounded-sm'],
    [['rounded-lg', 'rounded-(--radius)'], 'rounded-(--radius)'],
    [['shadow', 'shadow-xs'], 'shadow-xs'],
    [['backdrop-blur-sm', 'backdrop-blur-xs'], 'backdrop-blur-xs'],
    // `size="touch"` on Button / Toggle (96px, column layout) over the default size.
    [['h-10 px-4 py-2', 'h-24 flex-col px-3'], 'py-2 h-24 flex-col px-3'],
    // Motion tokens: named durations and easings replace each other and Tailwind's own.
    [['duration-fast', 'duration-slow'], 'duration-slow'],
    [['duration-200', 'duration-hero'], 'duration-hero'],
    [['duration-instant', 'duration-0'], 'duration-0'],
    [['ease-out', 'ease-exit'], 'ease-exit'],
    [['ease-exit', 'ease-in-out'], 'ease-in-out'],
    // Preset keyframe animations replace each other and `animate-none`.
    [['animate-shimmer', 'animate-none'], 'animate-none'],
    [['animate-spin', 'animate-brand-enter'], 'animate-brand-enter'],
    // `outline-hidden` (Tailwind 4's old `outline-none`) and a width are separate groups.
    [['outline-hidden', 'outline-2'], 'outline-hidden outline-2'],
  ])('%j merges to %s', (classes, expected) => {
    expect(cn(...classes)).toBe(expected)
  })

  // The merge lists are literal, so `cn` never pulls the preset (and tailwindcss-animate) into
  // a component bundle; this keeps them in step with the preset's theme.
  it('knows every motion key the preset defines', () => {
    const extend = cyUIPreset.theme?.extend as Record<string, Record<string, unknown>>
    expect([...CY_DURATIONS].sort()).toEqual(Object.keys(extend['transitionDuration']!).sort())
    expect([...CY_EASINGS].sort()).toEqual(Object.keys(extend['transitionTimingFunction']!).sort())
    expect([...CY_ANIMATIONS].sort()).toEqual(Object.keys(extend['animation']!).sort())
  })
})
