import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { ActionConfirmCard } from './action-confirm-card'

describe('ActionConfirmCard', () => {
  const baseProps = {
    action: "Mark 'Morning Run' complete",
    entityType: 'habit' as const,
    date: 'June 1st',
    time: '7:00 AM',
    onConfirm: vi.fn(),
    onDeny: vi.fn(),
  }

  it('renders action text', () => {
    render(<ActionConfirmCard {...baseProps} />)
    expect(screen.getByText("Mark 'Morning Run' complete")).toBeInTheDocument()
  })

  it('renders date and time', () => {
    render(<ActionConfirmCard {...baseProps} />)
    expect(screen.getByText(/June 1st/)).toBeInTheDocument()
    expect(screen.getByText(/7:00 AM/)).toBeInTheDocument()
  })

  it('renders entity type badge', () => {
    render(<ActionConfirmCard {...baseProps} />)
    expect(screen.getByText('habit')).toBeInTheDocument()
  })

  it('calls onConfirm when checkmark clicked', () => {
    const onConfirm = vi.fn()
    render(<ActionConfirmCard {...baseProps} onConfirm={onConfirm} />)
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('reveals reason input when X clicked', () => {
    render(<ActionConfirmCard {...baseProps} />)
    fireEvent.click(screen.getByRole('button', { name: /deny/i }))
    expect(screen.getByPlaceholderText(/why not/i)).toBeInTheDocument()
  })

  it('cancel hides reason input', () => {
    render(<ActionConfirmCard {...baseProps} />)
    fireEvent.click(screen.getByRole('button', { name: /deny/i }))
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByPlaceholderText(/why not/i)).not.toBeInTheDocument()
  })

  it('calls onDeny with reason when Send clicked', () => {
    const onDeny = vi.fn()
    render(<ActionConfirmCard {...baseProps} onDeny={onDeny} />)
    fireEvent.click(screen.getByRole('button', { name: /deny/i }))
    fireEvent.change(screen.getByPlaceholderText(/why not/i), {
      target: { value: 'wrong date' },
    })
    fireEvent.click(screen.getByRole('button', { name: /send/i }))
    expect(onDeny).toHaveBeenCalledWith('wrong date')
  })

  it('calls onDeny with empty string when Send clicked without reason', () => {
    const onDeny = vi.fn()
    render(<ActionConfirmCard {...baseProps} onDeny={onDeny} />)
    fireEvent.click(screen.getByRole('button', { name: /deny/i }))
    fireEvent.click(screen.getByRole('button', { name: /send/i }))
    expect(onDeny).toHaveBeenCalledWith('')
  })

  it('shows confirmed state after confirm', () => {
    render(<ActionConfirmCard {...baseProps} />)
    fireEvent.click(screen.getByRole('button', { name: /confirm/i }))
    expect(screen.getByText(/confirmed/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /confirm/i })).not.toBeInTheDocument()
  })

  it('shows denied state after deny + send', () => {
    render(<ActionConfirmCard {...baseProps} />)
    fireEvent.click(screen.getByRole('button', { name: /deny/i }))
    fireEvent.click(screen.getByRole('button', { name: /send/i }))
    expect(screen.getByText(/declined/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /deny/i })).not.toBeInTheDocument()
  })

  it('renders without time for goal entity type', () => {
    render(
      <ActionConfirmCard
        action="Create goal 'Write book'"
        entityType="goal"
        date="December 31st"
        onConfirm={vi.fn()}
        onDeny={vi.fn()}
      />,
    )
    expect(screen.getByText('December 31st')).toBeInTheDocument()
    expect(screen.queryByText(/7:00 AM/)).not.toBeInTheDocument()
  })

  it('renders event entity type badge with green styling', () => {
    render(
      <ActionConfirmCard
        action="Team standup"
        entityType="event"
        date="June 3rd"
        time="9:00 AM"
        onConfirm={vi.fn()}
        onDeny={vi.fn()}
      />,
    )
    expect(screen.getByText('event')).toBeInTheDocument()
  })

  it('renders activity entity type badge', () => {
    render(
      <ActionConfirmCard
        action="Log 'Morning run'"
        entityType="activity"
        date="June 3rd"
        time="7:00 AM"
        onConfirm={vi.fn()}
        onDeny={vi.fn()}
      />,
    )
    expect(screen.getByText('activity')).toBeInTheDocument()
  })

  it('renders detail text when detail prop is provided', () => {
    render(<ActionConfirmCard {...baseProps} detail="Streak: 7 days" />)
    expect(screen.getByText('Streak: 7 days')).toBeInTheDocument()
  })

  it('renders entity type badge even when date and time are both omitted', () => {
    render(
      <ActionConfirmCard
        action="Run backup"
        entityType="habit"
        onConfirm={vi.fn()}
        onDeny={vi.fn()}
      />,
    )
    const badge = screen.getByText('habit')
    expect(badge).toBeInTheDocument()
    expect(badge).not.toHaveClass('ml-2')
  })

  it('uses semantic tone text classes across badges and status states', () => {
    const { rerender } = render(<ActionConfirmCard {...baseProps} entityType="habit" />)
    expect(screen.getByText('habit')).toHaveClass('text-info-text')
    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveClass('text-success-text')
    expect(screen.getByRole('button', { name: 'Deny' })).toHaveClass('text-destructive-text')
    expect(screen.getByRole('button', { name: 'Deny' })).not.toHaveClass('dark:text-red-400')

    rerender(<ActionConfirmCard {...baseProps} entityType="event" />)
    expect(screen.getByText('event')).toHaveClass('text-success-text')

    rerender(<ActionConfirmCard {...baseProps} entityType="activity" />)
    expect(screen.getByText('activity')).toHaveClass('text-warning-text')

    rerender(<ActionConfirmCard {...baseProps} entityType="goal" />)
    expect(screen.getByText('goal')).toHaveClass('bg-chart-4/15', 'text-foreground')

    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(screen.getByText('Confirmed')).toHaveClass('text-success-text')
  })

  it('uses semantic destructive-text and dark AA classes on Declined badge', () => {
    render(<ActionConfirmCard {...baseProps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Deny' }))
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.getByText('Declined')).toHaveClass('text-destructive-text')
    expect(screen.getByText('Declined')).not.toHaveClass('dark:text-red-400')
  })

  it('labels the deny reason input and applies focus-visible rings to interactive buttons', () => {
    render(<ActionConfirmCard {...baseProps} />)
    const confirmBtn = screen.getByRole('button', { name: 'Confirm' })
    const denyBtn = screen.getByRole('button', { name: 'Deny' })
    for (const btn of [confirmBtn, denyBtn]) {
      expect(btn).toHaveClass('focus-visible:ring-2', 'focus-visible:ring-ring')
    }

    fireEvent.click(denyBtn)
    expect(screen.getByRole('textbox', { name: 'Reason for denying' })).toBeInTheDocument()
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' })
    const sendBtn = screen.getByRole('button', { name: 'Send' })
    for (const btn of [cancelBtn, sendBtn]) {
      expect(btn).toHaveClass('focus-visible:ring-2', 'focus-visible:ring-ring')
    }
  })
})

describe('ActionConfirmCard deny reason', () => {
  it('has a 44px target on a coarse pointer', () => {
    render(
      <ActionConfirmCard action="Do it" entityType="habit" onConfirm={vi.fn()} onDeny={vi.fn()} />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Deny' }))
    expect(screen.getByRole('textbox', { name: 'Reason for denying' })).toHaveClass(
      ...COARSE_TARGET.split(' '),
    )
  })
})

describe('ActionConfirmCard result announcement', () => {
  const props = { action: 'Do it', entityType: 'habit' as const }
  const card = (onConfirm = vi.fn(), onDeny = vi.fn()): React.JSX.Element => (
    <ActionConfirmCard {...props} onConfirm={onConfirm} onDeny={onDeny} />
  )
  const click = (name: string): void => {
    const button = screen.getByRole('button', { name })
    button.focus()
    fireEvent.click(button)
  }

  it('fills a status region that was there before the answer, and focuses it', () => {
    render(card())
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    expect(status).toHaveClass('sr-only')
    click('Confirm')
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toHaveTextContent('Confirmed')
    expect(status).toHaveFocus()
  })

  it('does the same after Send', () => {
    render(card())
    click('Deny')
    click('Send')
    expect(screen.getByRole('status')).toHaveTextContent('Declined')
    expect(screen.getByRole('status')).toHaveFocus()
  })

  it('returns focus to Deny after Cancel', () => {
    render(card())
    click('Deny')
    click('Cancel')
    expect(screen.getByRole('button', { name: 'Deny' })).toHaveFocus()
  })

  it('does not take focus from outside the card', () => {
    render(
      <>
        <button>Elsewhere</button>
        {card()}
      </>,
    )
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })

  it('does not take focus back from where onConfirm moved it', () => {
    const elsewhere = (): void => screen.getByRole('button', { name: 'Elsewhere' }).focus()
    render(
      <>
        <button>Elsewhere</button>
        {card(vi.fn(elsewhere))}
      </>,
    )
    click('Confirm')
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
  })
})
