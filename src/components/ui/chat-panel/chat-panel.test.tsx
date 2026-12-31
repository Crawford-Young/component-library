import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as React from 'react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { ChatPanel } from './chat-panel'

expect.extend(toHaveNoViolations)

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

describe('ChatPanel element per role', () => {
  it.each([
    { role: 'dialog', tag: 'DIV' },
    { role: 'alertdialog', tag: 'DIV' },
    { role: undefined, tag: 'ASIDE' },
  ])('renders a $tag for role $role and passes axe aria-allowed-role', async ({ role, tag }) => {
    const { container } = render(
      <ChatPanel open onOpenChange={vi.fn()} title="AI Assistant" role={role}>
        <p>content</p>
      </ChatPanel>,
    )
    const panel = container.querySelector('[aria-label="AI Assistant"]')!
    expect(panel.tagName).toBe(tag)
    expect(panel.getAttribute('role')).toBe(role ?? null)
    expect(
      await axe(container, { rules: { 'aria-allowed-role': { enabled: true } } }),
    ).toHaveNoViolations()
  })

  it('keeps the classes, props and inert state on the div', () => {
    const { container } = render(
      <ChatPanel
        open={false}
        onOpenChange={vi.fn()}
        title="AI Assistant"
        role="dialog"
        className="extra"
        data-testid="panel"
      >
        <p>content</p>
      </ChatPanel>,
    )
    const panel = container.querySelector<HTMLElement>('[data-testid="panel"]')!
    expect(panel).toHaveClass('extra', 'bg-surface', 'translate-x-full')
    expect(panel).toHaveAttribute('aria-hidden', 'true')
    expect(panel.inert).toBe(true)
  })

  it('keeps inert in step when the role changes the element', () => {
    const panel = (role?: string): React.JSX.Element => (
      <ChatPanel open={false} onOpenChange={vi.fn()} title="AI Assistant" role={role}>
        <p>content</p>
      </ChatPanel>
    )
    const { container, rerender } = render(panel())
    rerender(panel('dialog'))
    expect(container.querySelector<HTMLElement>('div[role="dialog"]')!.inert).toBe(true)
  })

  it('closes a dialog-role panel on Escape', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <ChatPanel open onOpenChange={onOpenChange} title="AI Assistant" role="dialog">
        <p>content</p>
      </ChatPanel>,
    )
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('ChatPanel focus', () => {
  function Demo({ modal }: { readonly modal?: boolean }): React.JSX.Element {
    const [open, setOpen] = React.useState(false)
    return (
      <>
        <button onClick={() => setOpen(true)}>Open chat</button>
        <button onClick={() => setOpen(false)}>Page button</button>
        <ChatPanel open={open} onOpenChange={setOpen} title="Panel" modal={modal}>
          <input aria-label="Message" />
          <button>Send</button>
        </ChatPanel>
      </>
    )
  }

  const opener = (): HTMLElement => screen.getByRole('button', { name: 'Open chat' })
  const panel = (): HTMLElement => screen.getByRole('complementary', { name: 'Panel' })
  const close = (): HTMLElement => screen.getByRole('button', { name: 'Close panel' })

  it('moves focus to the panel on open and back to the opener on close', async () => {
    const user = userEvent.setup()
    render(<Demo />)
    await user.click(opener())
    expect(panel()).toHaveFocus()
    await user.click(close())
    expect(opener()).toHaveFocus()
  })

  it('returns focus from a panel mounted open whose child took it', async () => {
    function Mounted(): React.JSX.Element {
      const [show, setShow] = React.useState(false)
      return (
        <>
          <button onClick={() => setShow(true)}>Open chat</button>
          {show && (
            <ChatPanel open onOpenChange={() => setShow(false)} title="Panel">
              {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a consumer doing this is the case under test */}
              <input aria-label="Message" autoFocus />
            </ChatPanel>
          )}
        </>
      )
    }
    const user = userEvent.setup()
    render(<Mounted />)
    await user.click(opener())
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(opener()).toHaveFocus()
  })

  it('keeps Tab and Shift+Tab inside a modal panel', async () => {
    const user = userEvent.setup()
    render(<Demo />)
    await user.click(opener())
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Send' })).toHaveFocus()
    await user.tab()
    expect(close()).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Send' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Send' })).toHaveFocus()
  })

  it('skips controls that are not rendered or not visible', async () => {
    const user = userEvent.setup()
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="Panel">
        <input aria-label="Attachment" type="file" style={{ display: 'none' }} />
        <button>Send</button>
        <div style={{ display: 'none' }}>
          <button>In a hidden parent</button>
        </div>
        <button style={{ visibility: 'hidden' }}>Invisible</button>
      </ChatPanel>,
    )
    await user.tab()
    expect(close()).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Send' })).toHaveFocus()
    await user.tab()
    expect(close()).toHaveFocus()
  })

  it('counts every control where checkVisibility is missing', async () => {
    const user = userEvent.setup()
    render(<Demo />)
    await user.click(opener())
    const send = screen.getByRole('button', { name: 'Send' })
    Object.defineProperty(send, 'checkVisibility', { value: undefined })
    await user.tab({ shift: true })
    expect(send).toHaveFocus()
  })

  it('brings Tab back into a modal panel after focus fell to the body', async () => {
    const user = userEvent.setup()
    render(<Demo />)
    await user.click(opener())
    ;(document.activeElement as HTMLElement).blur()
    await user.tab()
    expect(close()).toHaveFocus()
  })

  it('leaves Tab alone when focus is outside the panel', async () => {
    const user = userEvent.setup()
    render(<Demo />)
    await user.click(opener())
    opener().focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Page button' })).toHaveFocus()
  })

  it('does not trap Tab when non-modal', async () => {
    const user = userEvent.setup()
    render(<Demo modal={false} />)
    await user.click(opener())
    screen.getByRole('button', { name: 'Send' }).focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Send' })).not.toHaveFocus()
    expect(close()).not.toHaveFocus()
  })

  it('leaves focus where the user put it when it closes from outside', async () => {
    const user = userEvent.setup()
    render(<Demo modal={false} />)
    await user.click(opener())
    const outside = screen.getByRole('button', { name: 'Page button' })
    await user.click(outside)
    expect(outside).toHaveFocus()
  })

  it('takes focus when mounted open and modal', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="Panel">
        body
      </ChatPanel>,
    )
    expect(panel()).toHaveFocus()
  })

  it('does not steal focus when mounted open and non-modal', () => {
    render(
      <ChatPanel open onOpenChange={vi.fn()} title="Panel" modal={false}>
        body
      </ChatPanel>,
    )
    expect(document.body).toHaveFocus()
  })

  it('restores focus when unmounted while open', async () => {
    const user = userEvent.setup()
    function Conditional(): React.JSX.Element {
      const [open, setOpen] = React.useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Open chat</button>
          {open && (
            <ChatPanel open onOpenChange={setOpen} title="Panel">
              body
            </ChatPanel>
          )}
        </>
      )
    }
    render(<Conditional />)
    await user.click(opener())
    await user.click(close())
    expect(opener()).toHaveFocus()
  })
})
