import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOTION } from '@/lib/motion'
import { BrandSplash } from './brand-splash'

beforeEach(() => {
  vi.useRealTimers()
  vi.useFakeTimers({
    toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
  })
})

afterEach(() => {
  vi.useRealTimers()
})

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe('BrandSplash', () => {
  it('renders the whole wordmark with the possessive hidden in the initial phase', () => {
    const { container } = render(
      <BrandSplash wordmark="Cybond" splitIndex={2} onComplete={vi.fn()} />,
    )
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Loading Cybond')
    expect(screen.getByText('Cy')).toBeInTheDocument()
    expect(screen.getByText('bond')).toBeInTheDocument()
    // possessive is always in the DOM (no content toggle → no reflow); faded out until signal
    expect(container.querySelector('[data-possessive]')).toHaveStyle({ opacity: '0' })
  })

  it('fades the possessive in during the signal phase (not the split phase)', () => {
    const { container } = render(
      <BrandSplash wordmark="Cybond" splitIndex={2} onComplete={vi.fn()} />,
    )
    advance(400) // split — possessive still hidden
    expect(container.querySelector('[data-possessive]')).toHaveStyle({ opacity: '0' })
    advance(600) // signal — possessive fades in
    expect(container.querySelector('[data-possessive]')).toHaveStyle({ opacity: '1' })
  })

  it('renders the possessive wordmark as "Cy\'sbond" (gap comes from the split translate)', () => {
    const { container } = render(
      <BrandSplash wordmark="Cybond" splitIndex={2} onComplete={vi.fn()} />,
    )
    expect(container.querySelector('[data-wordmark]')?.textContent).toBe("Cy'sbond")
  })

  it('omits the possessive when possessive={false}', () => {
    const { container } = render(
      <BrandSplash wordmark="Cybond" splitIndex={2} possessive={false} onComplete={vi.fn()} />,
    )
    advance(400)
    expect(container.querySelector('[data-possessive]')).toBeNull()
    expect(container.querySelector('[data-wordmark]')?.textContent).toBe('Cybond')
  })

  it('fades the quote in at the split phase', () => {
    const { container } = render(
      <BrandSplash
        wordmark="Cybond"
        splitIndex={2}
        quote={{ text: 'Bond to what matters.', attribution: null }}
        onComplete={vi.fn()}
      />,
    )
    expect(container.querySelector('[data-quote]')).toHaveStyle({ opacity: '0' })
    advance(400)
    expect(container.querySelector('[data-quote]')).toHaveStyle({ opacity: '1' })
  })

  it('fires onComplete once, fades out, then unmounts', () => {
    const onComplete = vi.fn()
    render(<BrandSplash wordmark="Cybond" splitIndex={2} onComplete={onComplete} />)
    advance(400 + 600 + 1000)
    expect(onComplete).toHaveBeenCalledTimes(1)
    // overlay lingers at opacity-0 during the exit fade
    expect(screen.getByRole('status').className).toContain('opacity-0')
    advance(300)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    advance(2000)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('skips the signal phase when signal="none"', () => {
    const onComplete = vi.fn()
    render(<BrandSplash wordmark="Cybond" splitIndex={2} signal="none" onComplete={onComplete} />)
    advance(400 + 600)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('applies glow treatment to the right word during signal phase', () => {
    render(<BrandSplash wordmark="Cybond" splitIndex={2} signal="glow" onComplete={vi.fn()} />)
    advance(400 + 600)
    expect(screen.getByText('bond').className).toContain('text-accent-text')
  })

  it('applies dim treatment when signal="dim"', () => {
    render(<BrandSplash wordmark="Cybond" splitIndex={2} signal="dim" onComplete={vi.fn()} />)
    advance(400 + 600)
    expect(screen.getByText('bond').className).toContain('opacity-40')
  })

  it('renders the quote row when quote is provided', () => {
    render(
      <BrandSplash
        wordmark="Cybond"
        splitIndex={2}
        quote={{ text: 'Bond to what matters.', attribution: null }}
        onComplete={vi.fn()}
      />,
    )
    expect(screen.getByText('Bond to what matters.')).toBeInTheDocument()
  })

  it('renders quote attribution when present', () => {
    render(
      <BrandSplash
        wordmark="Cybond"
        splitIndex={2}
        quote={{ text: 'Q', attribution: 'CY' }}
        onComplete={vi.fn()}
      />,
    )
    expect(screen.getByText('— CY')).toBeInTheDocument()
  })

  it('respects custom durations', () => {
    const onComplete = vi.fn()
    render(
      <BrandSplash
        wordmark="Cytune"
        splitIndex={2}
        durations={{ initial: 100, split: 100, signal: 100 }}
        onComplete={onComplete}
      />,
    )
    advance(300)
    expect(onComplete).toHaveBeenCalledTimes(1)
  })

  it('sources phase-dwell defaults from the MOTION token scale', () => {
    // initial=slow(400) split=hero(600) → split begins at 400, signal at 1000
    const onComplete = vi.fn()
    render(<BrandSplash wordmark="Cybond" splitIndex={2} onComplete={onComplete} />)
    expect(MOTION.slow).toBe(400)
    expect(MOTION.hero).toBe(600)
    advance(400)
    expect(screen.getByText('bond').className).not.toContain('text-accent') // not glowing yet (split, pre-signal)
    advance(600)
    expect(screen.getByText('bond').className).toContain('text-accent-text') // signal
  })

  it('applies a deliberate entrance to the wordmark', () => {
    render(<BrandSplash wordmark="Cybond" splitIndex={2} onComplete={vi.fn()} />)
    expect(screen.getByText('Cy').closest('[data-wordmark]')?.className).toContain(
      'motion-safe:animate-brand-enter',
    )
  })

  it('uses brand ease token classes on the wordmark transitions', () => {
    const { container } = render(
      <BrandSplash wordmark="Cybond" splitIndex={2} onComplete={vi.fn()} />,
    )
    // slide span uses the in-out curve; possessive fade uses the out curve
    expect(screen.getByText('Cy').parentElement?.className).toContain('ease-in-out')
    expect(container.querySelector('[data-possessive]')?.className).toContain('ease-out')
  })

  it('applies handoffName as the wordmark view-transition-name', () => {
    const { container } = render(
      <BrandSplash
        wordmark="Cybond"
        splitIndex={2}
        handoffName="brand-wordmark"
        onComplete={vi.fn()}
      />,
    )
    const wm = container.querySelector('[data-wordmark]') as HTMLElement
    expect(wm.style.viewTransitionName).toBe('brand-wordmark')
  })

  it('holds the final frame without unmounting when exit="external"', () => {
    const onComplete = vi.fn()
    render(<BrandSplash wordmark="Cybond" splitIndex={2} exit="external" onComplete={onComplete} />)
    advance(400 + 600 + 1000)
    expect(onComplete).toHaveBeenCalledTimes(1)
    // overlay must stay visible — the consumer's view transition owns the exit
    expect(screen.getByRole('status').className).toContain('opacity-100')
    advance(5000)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('halves durations and splits without a slide under reduced motion', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    )
    const onComplete = vi.fn()
    render(<BrandSplash wordmark="Cybond" splitIndex={2} onComplete={onComplete} />)
    for (const half of [screen.getByText('Cy').parentElement, screen.getByText('bond')]) {
      expect(half?.className).toContain('translate-x-8')
      expect(half?.className).not.toContain('transition-transform')
    }
    advance(200 + 300 + 500) // initial 400, split 600, signal 1000, each * 0.5
    expect(onComplete).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  describe('under reduced motion', () => {
    beforeEach(() => {
      vi.stubGlobal(
        'matchMedia',
        vi.fn().mockReturnValue({
          matches: true,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }),
      )
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    const quote = { text: 'Know thyself.', attribution: null }

    it('shows the final state from the first render', () => {
      const { container } = render(
        <BrandSplash wordmark="Cybond" splitIndex={2} quote={quote} onComplete={vi.fn()} />,
      )
      const possessive = container.querySelector<HTMLElement>('[data-possessive]')!
      expect(possessive.style.opacity).toBe('1')
      expect(possessive).toHaveAttribute('aria-hidden', 'false')
      expect(container.querySelector<HTMLElement>('[data-quote]')!.style.opacity).toBe('1')
      expect(screen.getByText('bond')).toHaveClass('text-accent-text')
    })

    it('completes once and unmounts without a fade', () => {
      const onComplete = vi.fn()
      const { container } = render(
        <BrandSplash wordmark="Cybond" splitIndex={2} onComplete={onComplete} />,
      )
      advance(200 + 300 + 500) // the default phases, halved
      expect(onComplete).toHaveBeenCalledTimes(1)
      advance(0)
      expect(container).toBeEmptyDOMElement()
    })

    it('holds the final frame for an external exit', () => {
      const onComplete = vi.fn()
      render(
        <BrandSplash wordmark="Cybond" splitIndex={2} onComplete={onComplete} exit="external" />,
      )
      advance(5000)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('status')).toBeInTheDocument()
    })
  })

  it('still unmounts when onComplete changes during the exit fade', () => {
    const splash = (): React.JSX.Element => (
      <BrandSplash wordmark="Cybond" splitIndex={2} onComplete={() => {}} />
    )
    const { container, rerender } = render(splash())
    advance(400 + 600 + 1000)
    rerender(splash())
    advance(250)
    expect(container).toBeEmptyDOMElement()
  })

  it('animates the dimmed half only when motion is allowed', () => {
    render(<BrandSplash wordmark="Cybond" splitIndex={2} signal="dim" onComplete={vi.fn()} />)
    advance(400 + 600)
    expect(screen.getByText('bond')).toHaveClass('opacity-40', 'motion-safe:transition-opacity')
    expect(screen.getByText('bond')).not.toHaveClass('transition-opacity')
  })
})
