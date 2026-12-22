import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { StatusDot } from '@/components/ui/status-dot'
import { ListRow } from './list-row'

describe('ListRow', () => {
  it('renders the label with its leading, meta and action slots', () => {
    render(
      <ListRow
        leading={<span data-testid="lead">L</span>}
        meta="3m"
        action={<Button size="xs">Open</Button>}
      >
        agent-foo
      </ListRow>,
    )
    expect(screen.getByText('agent-foo')).toBeInTheDocument()
    expect(screen.getByTestId('lead')).toBeInTheDocument()
    expect(screen.getByText('3m')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open' })).toBeInTheDocument()
  })

  it('renders a static row by default: plain div main, not focusable, no button', () => {
    const { container } = render(<ListRow>agent-foo</ListRow>)
    const main = container.querySelector('[data-slot="list-row-main"]')!
    expect(main.tagName).toBe('DIV')
    expect(main).not.toHaveAttribute('tabindex')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('gives the static div main no focus-visible classes, since it can never take focus', () => {
    const { container } = render(<ListRow>agent-foo</ListRow>)
    const main = container.querySelector('[data-slot="list-row-main"]')!
    expect(main.className).not.toContain('focus-visible:')
  })

  it('omits the slot wrappers when leading, meta and action are not given', () => {
    const { container } = render(<ListRow>agent-foo</ListRow>)
    expect(container.querySelector('[data-slot="list-row-leading"]')).toBeNull()
    expect(container.querySelector('[data-slot="list-row-meta"]')).toBeNull()
    expect(container.querySelector('[data-slot="list-row-action"]')).toBeNull()
  })

  it.each([
    ['null', null],
    ['false', false],
  ] as const)('omits the slot wrappers when the slots are %s', (_, empty) => {
    const { container } = render(
      <ListRow leading={empty} meta={empty} action={empty}>
        agent-foo
      </ListRow>,
    )
    expect(container.querySelector('[data-slot="list-row-leading"]')).toBeNull()
    expect(container.querySelector('[data-slot="list-row-meta"]')).toBeNull()
    expect(container.querySelector('[data-slot="list-row-action"]')).toBeNull()
  })

  it('forwards ref, className and extra props to the root row element', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <ListRow
        ref={ref}
        className="custom-row"
        data-testid="row"
        aria-describedby="x"
        action={<Button size="xs">Open</Button>}
      >
        agent-foo
      </ListRow>,
    )
    const root = screen.getByTestId('row')
    expect(ref.current).toBe(root)
    expect(root).toHaveAttribute('data-slot', 'list-row')
    expect(root).toHaveClass('custom-row')
    expect(root).toHaveAttribute('aria-describedby', 'x')
    // The root spans the whole row: main area and action are both inside it.
    expect(root).toContainElement(screen.getByText('agent-foo'))
    expect(root).toContainElement(screen.getByRole('button', { name: 'Open' }))
  })

  it('supports the documented current-row pattern: aria-current on the main, has-[] on the root', () => {
    render(
      <ListRow
        asChild
        data-testid="row"
        className="has-[[aria-current=true]]:bg-surface-raised"
        action={<Button size="xs">Open</Button>}
      >
        <button type="button" aria-current="true">
          agent-foo
        </button>
      </ListRow>,
    )
    // Announced on the interactive element, where screen readers read aria-current.
    expect(screen.getByRole('button', { current: true })).toHaveAccessibleName('agent-foo')
    const root = screen.getByTestId('row')
    expect(root).not.toHaveAttribute('aria-current')
    expect(root).toHaveClass('has-[[aria-current=true]]:bg-surface-raised')
    expect(root.matches(':has([aria-current=true])')).toBe(true)
  })

  describe('asChild', () => {
    it('makes the child element the main hit area, named by its label and meta', async () => {
      const user = userEvent.setup()
      const onClick = vi.fn()
      render(
        <ListRow asChild leading={<StatusDot state="needs-you" />} meta="waiting 3m">
          <button type="button" onClick={onClick}>
            agent-foo
          </button>
        </ListRow>,
      )
      const main = screen.getByRole('button', { name: 'agent-foo waiting 3m' })
      expect(main).toHaveAttribute('data-slot', 'list-row-main')
      await user.click(main)
      expect(onClick).toHaveBeenCalledOnce()
    })

    it('renders a link when the child is an anchor', () => {
      render(
        <ListRow asChild>
          <a href="/agents/foo">agent-foo</a>
        </ListRow>,
      )
      expect(screen.getByRole('link', { name: 'agent-foo' })).toHaveAttribute('href', '/agents/foo')
    })

    it('leaves the child its own ref, className and props, merging in the main layout', () => {
      const rowRef = React.createRef<HTMLDivElement>()
      const mainRef = React.createRef<HTMLButtonElement>()
      render(
        <ListRow asChild ref={rowRef} data-testid="row">
          <button type="button" ref={mainRef} className="custom-main" data-testid="main">
            agent-foo
          </button>
        </ListRow>,
      )
      const main = screen.getByTestId('main')
      expect(mainRef.current).toBe(main)
      expect(rowRef.current).toBe(screen.getByTestId('row'))
      expect(main).toHaveClass('custom-main', 'flex-1')
    })

    it('carries a visible focus-visible ring on the interactive main element', () => {
      render(
        <ListRow asChild>
          <button type="button">agent-foo</button>
        </ListRow>,
      )
      const tokens = screen.getByRole('button').className.split(/\s+/)
      expect(tokens).toContain('focus-visible:ring-2')
      expect(tokens).toContain('focus-visible:ring-ring')
    })

    it('applies hover:bg-surface-raised without overriding meta color (#201)', () => {
      render(
        <ListRow asChild meta="3m">
          <button type="button">agent-foo</button>
        </ListRow>,
      )
      const tokens = screen.getByRole('button').className.split(/\s+/)
      expect(tokens).toContain('hover:bg-surface-raised')
      expect(tokens).not.toContain('[&:hover_[data-slot=list-row-meta]]:text-foreground')
    })

    it('keeps the action a sibling of the main hit area, never nested inside it', async () => {
      const user = userEvent.setup()
      const onMain = vi.fn()
      const onAction = vi.fn()
      render(
        <ListRow
          asChild
          action={
            <Button size="xs" onClick={onAction}>
              Approve
            </Button>
          }
        >
          <button type="button" onClick={onMain}>
            agent-foo
          </button>
        </ListRow>,
      )
      const main = screen.getByRole('button', { name: 'agent-foo' })
      const action = screen.getByRole('button', { name: 'Approve' })
      expect(main.contains(action)).toBe(false)
      expect(action.contains(main)).toBe(false)

      await user.click(action)
      expect(onAction).toHaveBeenCalledOnce()
      expect(onMain).not.toHaveBeenCalled()
    })

    it('is keyboard operable: Tab reaches the row then its action, Enter activates the row', async () => {
      const user = userEvent.setup()
      const onMain = vi.fn()
      render(
        <ListRow asChild action={<Button size="xs">Approve</Button>}>
          <button type="button" onClick={onMain}>
            agent-foo
          </button>
        </ListRow>,
      )
      await user.tab()
      expect(screen.getByRole('button', { name: 'agent-foo' })).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onMain).toHaveBeenCalledOnce()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Approve' })).toHaveFocus()
    })
  })

  it('composes a Badge chip trigger opening a popover list of rows', async () => {
    const user = userEvent.setup()
    render(
      <Popover>
        <PopoverTrigger asChild>
          <Badge asChild variant="warning">
            <button type="button">2 need you</button>
          </Badge>
        </PopoverTrigger>
        <PopoverContent>
          <ul aria-label="Needs you">
            {['agent-foo', 'agent-bar'].map((name) => (
              <li key={name}>
                <ListRow
                  asChild
                  leading={<StatusDot state="needs-you" />}
                  action={<Button size="xs">Approve</Button>}
                >
                  <button type="button">{name}</button>
                </ListRow>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>,
    )
    const trigger = screen.getByRole('button', { name: '2 need you' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const list = await screen.findByRole('list', { name: 'Needs you' })
    expect(list.querySelectorAll('li')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'agent-bar' })).toBeInTheDocument()
  })

  describe('size', () => {
    it('keeps the compact row by default', () => {
      const { container } = render(<ListRow meta="3m">agent-foo</ListRow>)
      const root = container.querySelector('[data-slot="list-row"]')!
      const main = container.querySelector('[data-slot="list-row-main"]')!
      expect(root).toHaveAttribute('data-size', 'default')
      expect(main.className.split(/\s+/)).toEqual(expect.arrayContaining(['py-1.5', 'text-sm']))
      expect(main.className).not.toContain('min-h-24')
    })

    it('size="touch" gives the main hit area a 96px minimum height and larger type', () => {
      const { container } = render(
        <ListRow asChild size="touch" leading={<span>L</span>} meta="3m">
          <button type="button">agent-foo</button>
        </ListRow>,
      )
      expect(container.querySelector('[data-slot="list-row"]')).toHaveAttribute(
        'data-size',
        'touch',
      )
      const main = screen.getByRole('button', { name: 'L agent-foo 3m' })
      const tokens = main.className.split(/\s+/)
      expect(tokens).toEqual(expect.arrayContaining(['min-h-24', 'text-lg']))
      expect(tokens).not.toContain('text-sm')
      const meta = container.querySelector('[data-slot="list-row-meta"]')!
      expect(meta.className.split(/\s+/)).toContain('text-base')
      const leading = container.querySelector('[data-slot="list-row-leading"]')!
      expect(leading.className).toContain('[&_svg]:size-6')
    })

    it('treats size={null} (allowed by the variant props) as the default size', () => {
      const { container } = render(
        <ListRow size={null} meta="3m">
          agent-foo
        </ListRow>,
      )
      expect(container.querySelector('[data-slot="list-row"]')).toHaveAttribute(
        'data-size',
        'default',
      )
      const main = container.querySelector('[data-slot="list-row-main"]')!
      expect(main.className.split(/\s+/)).toEqual(expect.arrayContaining(['py-1.5', 'text-sm']))
      const meta = container.querySelector('[data-slot="list-row-meta"]')!
      expect(meta.className.split(/\s+/)).toContain('text-xs')
    })

    it('size="touch" also applies to the static div main', () => {
      const { container } = render(<ListRow size="touch">agent-foo</ListRow>)
      const main = container.querySelector('[data-slot="list-row-main"]')!
      expect(main.className.split(/\s+/)).toContain('min-h-24')
    })
  })

  describe('settings size and description', () => {
    it('size="settings" gives the main 48px min height and the root a hairline divider that the last row drops', () => {
      const { container } = render(<ListRow size="settings">Notifications</ListRow>)
      const root = container.querySelector('[data-slot="list-row"]')!
      expect(root).toHaveAttribute('data-size', 'settings')
      expect(root.className.split(/\s+/)).toEqual(
        expect.arrayContaining([
          'border-b',
          'border-border',
          '[:not(li)>&:last-child]:border-b-0',
          '[li:last-child>&]:border-b-0',
        ]),
      )
      const main = container.querySelector('[data-slot="list-row-main"]')!
      expect(main.className.split(/\s+/)).toContain('min-h-12')
    })

    it('adds no divider classes for the other sizes', () => {
      const { container } = render(<ListRow size="touch">x</ListRow>)
      expect(container.querySelector('[data-slot="list-row"]')!.className).not.toContain('border-b')
    })

    it('renders a description under the label and leaves no description slot without one', () => {
      const { container, rerender } = render(
        <ListRow description="Email me weekly">Digest</ListRow>,
      )
      const desc = container.querySelector('[data-slot="list-row-description"]')!
      expect(desc).toHaveTextContent('Email me weekly')
      expect(desc.id).not.toBe('')
      expect(screen.getByText('Digest').compareDocumentPosition(desc)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
      rerender(<ListRow description={null}>Digest</ListRow>)
      expect(container.querySelector('[data-slot="list-row-description"]')).toBeNull()
      rerender(<ListRow description={false}>Digest</ListRow>)
      expect(container.querySelector('[data-slot="list-row-description"]')).toBeNull()
    })

    it('points an asChild interactive main at the description with aria-describedby', () => {
      render(
        <ListRow asChild description="Email me weekly">
          <button type="button">Digest</button>
        </ListRow>,
      )
      const button = screen.getByRole('button')
      const desc = document.querySelector('[data-slot="list-row-description"]')!
      expect(button).toHaveAttribute('aria-describedby', desc.id)
    })

    it('keeps the asChild child own aria-describedby alongside the description id', () => {
      render(
        <ListRow asChild description="Help">
          <button type="button" aria-describedby="other">
            Digest
          </button>
        </ListRow>,
      )
      const desc = document.querySelector('[data-slot="list-row-description"]')!
      expect(screen.getByRole('button')).toHaveAttribute('aria-describedby', `other ${desc.id}`)
    })

    it('uses a caller-supplied descriptionId', () => {
      render(
        <ListRow description="Help" descriptionId="my-help">
          Digest
        </ListRow>,
      )
      expect(document.getElementById('my-help')).toHaveAttribute(
        'data-slot',
        'list-row-description',
      )
    })

    it('sets no aria-describedby on an asChild main without a description', () => {
      render(
        <ListRow asChild>
          <button type="button">Digest</button>
        </ListRow>,
      )
      expect(screen.getByRole('button')).not.toHaveAttribute('aria-describedby')
    })

    it('lets a Switch in the action slot be named by the label id', () => {
      render(
        <ListRow
          size="settings"
          description="Help"
          action={<button aria-labelledby="lbl">x</button>}
        >
          <span id="lbl">Notifications</span>
        </ListRow>,
      )
      expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument()
    })
  })

  it('has displayName ListRow', () => {
    expect(ListRow.displayName).toBe('ListRow')
  })
})
