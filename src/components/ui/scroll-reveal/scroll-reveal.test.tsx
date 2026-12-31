import { render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'
import { STATIC_REVEAL } from '@/lib/static-reveal'
import { ScrollReveal } from './scroll-reveal'

vi.mock('@/lib/use-prefers-reduced-motion', () => ({ usePrefersReducedMotion: vi.fn(() => false) }))

class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeAll(() => {
  vi.stubGlobal('IntersectionObserver', IntersectionObserverStub)
})

beforeEach(() => {
  vi.mocked(usePrefersReducedMotion).mockReturnValue(false)
})

describe('ScrollReveal', () => {
  it('renders children', () => {
    render(<ScrollReveal>section content</ScrollReveal>)
    expect(screen.getByText('section content')).toBeInTheDocument()
  })

  it('starts hidden (opacity 0)', () => {
    const { container } = render(<ScrollReveal>content</ScrollReveal>)
    // framer-motion 15 renders an initial opacity of 0 as 0.001 (keeps the element observable)
    expect((container.firstChild as HTMLElement).style.opacity).toBe('0.001')
  })

  it('merges custom className', () => {
    const { container } = render(<ScrollReveal className="mt-8">content</ScrollReveal>)
    expect((container.firstChild as HTMLElement).className).toContain('mt-8')
  })

  it('forwards ref to the wrapper element', () => {
    const ref = { current: null as HTMLDivElement | null }
    render(<ScrollReveal ref={ref}>content</ScrollReveal>)
    expect(ref.current).toBeInstanceOf(HTMLElement)
  })

  it('renders children directly when staggerChildren is off', () => {
    const { container } = render(
      <ScrollReveal>
        <span>a</span>
        <span>b</span>
      </ScrollReveal>,
    )
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.querySelectorAll('div')).toHaveLength(0)
  })

  it('wraps each child for staggering when staggerChildren is on', () => {
    const { container } = render(
      <ScrollReveal staggerChildren>
        <span>a</span>
        <span>b</span>
        <span>c</span>
      </ScrollReveal>,
    )
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.querySelectorAll(':scope > div')).toHaveLength(3)
  })

  it.each([{ staggerChildren: false }, { staggerChildren: true }])(
    'is shown before it enters the viewport under reduced motion ($staggerChildren)',
    ({ staggerChildren }) => {
      vi.mocked(usePrefersReducedMotion).mockReturnValue(true)
      const { container } = render(
        <ScrollReveal staggerChildren={staggerChildren}>
          <span>content</span>
        </ScrollReveal>,
      )
      const wrapper = container.firstChild as HTMLElement
      for (const node of [wrapper, ...wrapper.querySelectorAll<HTMLElement>('div')]) {
        expect(node.style.opacity).toBe('1')
      }
    },
  )

  // The server cannot know the preference, so its markup starts hidden: CSS has to show it.
  it('carries the static classes on every element framer hides', () => {
    const { container } = render(
      <ScrollReveal staggerChildren>
        <span>content</span>
      </ScrollReveal>,
    )
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper).toHaveClass(...STATIC_REVEAL.split(' '))
    expect(wrapper.firstChild).toHaveClass(...STATIC_REVEAL.split(' '))
  })

  it('respects reduced motion (no y offset in hidden state)', () => {
    vi.mocked(usePrefersReducedMotion).mockReturnValue(true)
    const { container } = render(<ScrollReveal>content</ScrollReveal>)
    const el = container.firstChild as HTMLElement
    expect(el.style.transform === '' || el.style.transform === 'none').toBe(true)
  })
})

describe('STATIC_REVEAL in print', () => {
  it('shows content that was never scrolled to', () => {
    expect(STATIC_REVEAL).toContain('print:!opacity-100')
    expect(STATIC_REVEAL).toContain('print:!transform-none')
  })

  it('spells every important class so Tailwind 3 and 4 both read it', () => {
    for (const cls of STATIC_REVEAL.split(' ')) expect(cls).toMatch(/:![a-z]/)
  })
})
