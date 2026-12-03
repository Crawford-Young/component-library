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

  it('renders a static row by default: not focusable, no button', () => {
    render(<ListRow data-testid="row">agent-foo</ListRow>)
    const main = screen.getByTestId('row')
    expect(main.tagName).toBe('DIV')
    expect(main).not.toHaveAttribute('tabindex')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('omits the slot wrappers when leading, meta and action are not given', () => {
    const { container } = render(<ListRow>agent-foo</ListRow>)
    expect(container.querySelector('[data-slot="list-row-leading"]')).toBeNull()
    expect(container.querySelector('[data-slot="list-row-meta"]')).toBeNull()
    expect(container.querySelector('[data-slot="list-row-action"]')).toBeNull()
  })

  it('forwards ref, className and extra props to the main element', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <ListRow ref={ref} className="custom-row" data-testid="row" aria-describedby="x">
        agent-foo
      </ListRow>,
    )
    const main = screen.getByTestId('row')
    expect(ref.current).toBe(main)
    expect(main).toHaveClass('custom-row')
    expect(main).toHaveAttribute('aria-describedby', 'x')
    expect(main).toHaveAttribute('data-slot', 'list-row-main')
  })

  it('carries a visible focus-visible ring on the main element', () => {
    render(<ListRow data-testid="row">agent-foo</ListRow>)
    const tokens = screen.getByTestId('row').className.split(/\s+/)
    expect(tokens).toContain('focus-visible:ring-2')
    expect(tokens).toContain('focus-visible:ring-ring')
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

    it('forwards ref to the child element', () => {
      const ref = React.createRef<HTMLDivElement>()
      render(
        <ListRow asChild ref={ref}>
          <button type="button">agent-foo</button>
        </ListRow>,
      )
      expect(ref.current).toBe(screen.getByRole('button', { name: 'agent-foo' }))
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

  it('has displayName ListRow', () => {
    expect(ListRow.displayName).toBe('ListRow')
  })
})
