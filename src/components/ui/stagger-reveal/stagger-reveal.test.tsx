import { render, screen } from '@testing-library/react'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'
import { STATIC_REVEAL } from '@/lib/static-reveal'
import { StaggerReveal } from './stagger-reveal'

vi.mock('@/lib/use-prefers-reduced-motion', () => ({ usePrefersReducedMotion: vi.fn(() => false) }))

// happy-dom rejects Animation.finished when framer-motion 15 cancels a WAAPI animation on
// unmount; removing animate() makes it fall back to its JS animation loop.
let animateDescriptor: PropertyDescriptor | undefined

beforeAll(() => {
  animateDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')
  Reflect.deleteProperty(Element.prototype, 'animate')
})

afterAll(() => {
  if (animateDescriptor) Object.defineProperty(Element.prototype, 'animate', animateDescriptor)
})

beforeEach(() => {
  vi.mocked(usePrefersReducedMotion).mockReturnValue(false)
})

describe('StaggerReveal', () => {
  it('renders all children', () => {
    render(
      <StaggerReveal>
        <span>a</span>
        <span>b</span>
      </StaggerReveal>,
    )
    expect(screen.getByText('a')).toBeInTheDocument()
    expect(screen.getByText('b')).toBeInTheDocument()
  })

  it('wraps each child in its own animation wrapper', () => {
    const { container } = render(
      <StaggerReveal>
        <span>a</span>
        <span>b</span>
        <span>c</span>
      </StaggerReveal>,
    )
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.querySelectorAll(':scope > div')).toHaveLength(3)
  })

  it('starts each item hidden (opacity 0)', () => {
    const { container } = render(
      <StaggerReveal>
        <span>a</span>
      </StaggerReveal>,
    )
    const item = (container.firstChild as HTMLElement).firstChild as HTMLElement
    // framer-motion 15 renders an initial opacity of 0 as 0.001 (keeps the element observable)
    expect(item.style.opacity).toBe('0.001')
  })

  it('merges custom className on the container', () => {
    const { container } = render(
      <StaggerReveal className="grid grid-cols-3">
        <span>a</span>
      </StaggerReveal>,
    )
    expect((container.firstChild as HTMLElement).className).toContain('grid-cols-3')
  })

  it('forwards ref to the container', () => {
    const ref = { current: null as HTMLDivElement | null }
    render(
      <StaggerReveal ref={ref}>
        <span>a</span>
      </StaggerReveal>,
    )
    expect(ref.current).toBeInstanceOf(HTMLElement)
  })

  it('accepts a custom stagger step', () => {
    const { container } = render(
      <StaggerReveal staggerMs={30}>
        <span>a</span>
        <span>b</span>
      </StaggerReveal>,
    )
    expect((container.firstChild as HTMLElement).querySelectorAll(':scope > div')).toHaveLength(2)
  })

  it('carries the static classes on every item framer hides', () => {
    const { container } = render(
      <StaggerReveal>
        <span>a</span>
      </StaggerReveal>,
    )
    expect(container.firstChild!.firstChild).toHaveClass(...STATIC_REVEAL.split(' '))
  })

  it('respects reduced motion (items shown at once, no y offset)', () => {
    vi.mocked(usePrefersReducedMotion).mockReturnValue(true)
    const { container } = render(
      <StaggerReveal>
        <span>a</span>
      </StaggerReveal>,
    )
    const item = (container.firstChild as HTMLElement).firstChild as HTMLElement
    expect(item.style.transform === '' || item.style.transform === 'none').toBe(true)
    expect(item.style.opacity).toBe('1')
  })
})
