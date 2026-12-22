import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ChatFab } from './chat-fab'

describe('ChatFab', () => {
  it('renders button with accessible label', () => {
    render(<ChatFab onClick={vi.fn()} />)
    expect(screen.getByRole('button', { name: /open ai assistant/i })).toBeInTheDocument()
  })

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<ChatFab onClick={onClick} />)
    await user.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('merges custom className', () => {
    render(<ChatFab onClick={vi.fn()} className="custom" />)
    expect(screen.getByRole('button').className).toContain('custom')
  })

  it('renders a custom icon in place of the default', () => {
    render(<ChatFab onClick={vi.fn()} icon={<span data-testid="custom-icon" />} />)
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument()
    expect(document.querySelector('svg')).not.toBeInTheDocument()
  })

  it('uses a custom aria-label', () => {
    render(<ChatFab onClick={vi.fn()} label="Open help" />)
    expect(screen.getByRole('button', { name: 'Open help' })).toBeInTheDocument()
  })

  it('drops fixed positioning when position="static"', () => {
    render(<ChatFab onClick={vi.fn()} position="static" />)
    const btn = screen.getByRole('button')
    expect(btn.className).not.toContain('fixed')
    expect(btn.className).toContain('static')
  })

  describe('bottomOffset', () => {
    it('renders the default placement with no inline style when absent', () => {
      render(<ChatFab onClick={vi.fn()} />)
      const btn = screen.getByRole('button')
      expect(btn.className).toContain('bottom-6')
      expect(btn).not.toHaveAttribute('style')
    })

    it('adds the offset and the safe-area inset to the bottom position', () => {
      render(<ChatFab onClick={vi.fn()} bottomOffset="4rem" />)
      const btn = screen.getByRole('button')
      expect(btn.style.getPropertyValue('--chat-fab-bottom-offset')).toBe('4rem')
      expect(btn.className).not.toContain('bottom-6')
      // A class, not inline style, so a consumer's `md:bottom-6` can undo it (#575).
      expect(btn.style.bottom).toBe('')
      expect(btn.className).toContain(
        'bottom-[calc(1.5rem+var(--chat-fab-bottom-offset)+env(safe-area-inset-bottom,0px))]',
      )
    })

    it('keeps a consumer md:bottom-6 alongside the offset class', () => {
      render(<ChatFab onClick={vi.fn()} bottomOffset="4rem" className="md:bottom-6" />)
      const btn = screen.getByRole('button')
      expect(btn.className).toContain('md:bottom-6')
      expect(btn.className).toContain('var(--chat-fab-bottom-offset)')
    })

    it('reads a number as px', () => {
      render(<ChatFab onClick={vi.fn()} bottomOffset={72} />)
      expect(screen.getByRole('button').style.getPropertyValue('--chat-fab-bottom-offset')).toBe(
        '72px',
      )
    })

    it('accepts 0 as an offset (safe-area only)', () => {
      render(<ChatFab onClick={vi.fn()} bottomOffset={0} />)
      expect(screen.getByRole('button').style.getPropertyValue('--chat-fab-bottom-offset')).toBe(
        '0px',
      )
    })

    it.each([
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
      ['an empty string', ''],
      ['a blank string', '  '],
    ])('treats %s as no offset', (_name, value) => {
      render(<ChatFab onClick={vi.fn()} bottomOffset={value} />)
      const btn = screen.getByRole('button')
      expect(btn).not.toHaveAttribute('style')
      expect(btn.className).toContain('bottom-6')
    })

    it('is ignored when position="static"', () => {
      render(<ChatFab onClick={vi.fn()} position="static" bottomOffset={72} />)
      const btn = screen.getByRole('button')
      expect(btn).not.toHaveAttribute('style')
      expect(btn.className).not.toContain('chat-fab-bottom-offset')
    })
  })
})

describe('ChatFab shadow (#649)', () => {
  it('casts a neutral shadow', () => {
    render(<ChatFab onClick={() => undefined} />)
    const fab = screen.getByRole('button')
    expect(fab).toHaveClass('shadow-xl')
    expect(fab.className).not.toContain('shadow-accent')
  })

  it('draws the Lucide message icon at 20px, hidden from assistive tech (#649)', () => {
    render(<ChatFab onClick={() => {}} />)
    const icon = screen.getByRole('button').querySelector('svg')
    expect(icon).toHaveClass('lucide-message-square', 'h-5', 'w-5')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
  })
})
