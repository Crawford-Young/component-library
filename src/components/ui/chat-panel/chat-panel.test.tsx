import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ChatPanel } from './chat-panel'

describe('ChatPanel', () => {
  it('renders children when open', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="AI Assistant">
        <p>chat content</p>
      </ChatPanel>,
    )
    expect(screen.getByText('chat content')).toBeInTheDocument()
  })

  it('tells a pinned table column which surface it sits on', () => {
    const { container } = render(
      <ChatPanel open onOpenChange={vi.fn()} title="AI Assistant">
        <p>chat content</p>
      </ChatPanel>,
    )
    expect(container.querySelector('[class*="--panel-surface"]')).toHaveClass(
      'bg-surface',
      '[--panel-surface:var(--surface)]',
    )
  })

  it('does not render children when closed', () => {
    render(
      <ChatPanel open={false} onOpenChange={vi.fn()} title="AI Assistant">
        <p>chat content</p>
      </ChatPanel>,
    )
    expect(screen.queryByText('chat content')).not.toBeInTheDocument()
  })

  it('calls onOpenChange(false) when close button clicked', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <ChatPanel open onOpenChange={onOpenChange} title="AI Assistant">
        <p>content</p>
      </ChatPanel>,
    )
    await user.click(screen.getByRole('button', { name: /close/i }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('renders title in panel header', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="Schedule Advisor">
        <p>content</p>
      </ChatPanel>,
    )
    expect(screen.getByText('Schedule Advisor')).toBeInTheDocument()
  })

  it('calls onOpenChange(false) when backdrop clicked', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <ChatPanel open onOpenChange={onOpenChange} title="AI Assistant">
        <p>content</p>
      </ChatPanel>,
    )
    const backdrop = document.querySelector('[aria-hidden="true"]') as HTMLElement
    await user.click(backdrop)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('renders a header slot in place of the title text', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="Panel" header={<h2>Custom</h2>}>
        body
      </ChatPanel>,
    )
    expect(screen.getByRole('heading', { name: 'Custom' })).toBeInTheDocument()
    expect(screen.queryByText('Panel')).not.toBeInTheDocument()
  })

  it('keeps title as the aside aria-label when header is provided', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="Panel" header={<h2>Custom</h2>}>
        body
      </ChatPanel>,
    )
    expect(screen.getByLabelText('Panel')).toBeInTheDocument()
  })

  it('renders actions between the header and the close button', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="Panel" actions={<button>Act</button>}>
        body
      </ChatPanel>,
    )
    expect(screen.getByRole('button', { name: 'Act' })).toBeInTheDocument()
  })

  it('renders no backdrop when modal={false}', () => {
    const { container } = render(
      <ChatPanel open onOpenChange={vi.fn()} title="Panel" modal={false}>
        body
      </ChatPanel>,
    )
    expect(container.querySelector('.backdrop-blur-xs')).not.toBeInTheDocument()
  })

  it('spreads rest props (style, data-testid, role) onto the aside', () => {
    render(
      <ChatPanel
        open
        onOpenChange={vi.fn()}
        title="Panel"
        role="dialog"
        data-testid="popup"
        style={{ top: '10px' }}
      >
        body
      </ChatPanel>,
    )
    const aside = screen.getByTestId('popup')
    expect(aside).toHaveAttribute('role', 'dialog')
    expect(aside).toHaveStyle({ top: '10px' })
  })

  it('caps panel width to the viewport with max-w-full', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="AI Assistant" data-testid="panel">
        <p>content</p>
      </ChatPanel>,
    )
    expect(screen.getByTestId('panel')).toHaveClass('w-[380px]', 'max-w-full')
  })

  it('marks the closed off-screen panel aria-hidden and inert', () => {
    const { rerender } = render(
      <ChatPanel open={false} onOpenChange={vi.fn()} title="AI Assistant" data-testid="panel">
        <p>content</p>
      </ChatPanel>,
    )
    const closedAside = screen.getByTestId('panel')
    expect(closedAside).toHaveAttribute('aria-hidden', 'true')
    expect(closedAside.inert).toBe(true)

    rerender(
      <ChatPanel open onOpenChange={vi.fn()} title="AI Assistant" data-testid="panel">
        <p>content</p>
      </ChatPanel>,
    )
    const openAside = screen.getByTestId('panel')
    expect(openAside).toHaveAttribute('aria-hidden', 'false')
    expect(openAside.inert).toBe(false)
  })

  it('closes on Escape when open and ignores other keys or Escape when closed', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const { rerender } = render(
      <ChatPanel open={false} onOpenChange={onOpenChange} title="AI Assistant">
        <p>content</p>
      </ChatPanel>,
    )
    await user.keyboard('{Escape}')
    expect(onOpenChange).not.toHaveBeenCalled()

    rerender(
      <ChatPanel open onOpenChange={onOpenChange} title="AI Assistant">
        <p>content</p>
      </ChatPanel>,
    )
    await user.keyboard('{Enter}')
    expect(onOpenChange).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('does not close on a default-prevented Escape event', () => {
    const onOpenChange = vi.fn()
    render(
      <ChatPanel open onOpenChange={onOpenChange} title="AI Assistant">
        <p>content</p>
      </ChatPanel>,
    )
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })
    event.preventDefault()
    document.dispatchEvent(event)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('gives the close button a 36px hit target and focus-visible ring', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="AI Assistant">
        <p>content</p>
      </ChatPanel>,
    )
    const closeBtn = screen.getByRole('button', { name: 'Close panel' })
    expect(closeBtn).toHaveClass(
      'h-9',
      'w-9',
      'focus-visible:ring-2',
      'focus-visible:ring-ring',
      'focus-visible:ring-offset-2',
    )
  })

  it('draws the Lucide X at 16px, hidden from assistive tech (#649)', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="AI Assistant">
        <p>content</p>
      </ChatPanel>,
    )
    const icon = screen.getByRole('button', { name: 'Close panel' }).querySelector('svg')
    expect(icon).toHaveClass('lucide-x', 'h-4', 'w-4')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
  })
})
