import * as React from 'react'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import { RadioGroup } from '@/components/ui/radio-group'
import { ChoiceCard } from './choice-card'

expect.extend(toHaveNoViolations)

function Plans({
  onValueChange,
}: {
  readonly onValueChange?: (value: string) => void
}): React.JSX.Element {
  return (
    <RadioGroup aria-label="Plan" defaultValue="solo" onValueChange={onValueChange}>
      <ChoiceCard value="solo" title="Solo" description="One calendar" icon={<svg />} />
      <ChoiceCard value="team" title="Team" description="Shared calendars" />
      <ChoiceCard value="org" title="Organisation" disabled />
    </RadioGroup>
  )
}

const card = (name: RegExp): HTMLElement => screen.getByRole('radio', { name })

describe('ChoiceCard', () => {
  it('is a radio named by its title and description', () => {
    render(<Plans />)
    expect(screen.getAllByRole('radio')).toHaveLength(3)
    expect(card(/Solo.*One calendar/)).toBeChecked()
    expect(card(/Team.*Shared calendars/)).not.toBeChecked()
  })

  it('selects one card at a time, by click and by arrow key', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(<Plans onValueChange={onValueChange} />)
    await user.click(card(/Team/))
    expect(card(/Team/)).toBeChecked()
    expect(card(/Solo/)).not.toBeChecked()
    // Radix moves focus in a timeout and selects while the key is still down.
    await user.keyboard('{ArrowUp>}')
    await waitFor(() => expect(card(/Solo/)).toHaveFocus())
    await user.keyboard('{/ArrowUp}')
    expect(onValueChange.mock.calls.map(([v]) => v as string)).toEqual(['team', 'solo'])
  })

  it('cannot be chosen while disabled', async () => {
    const user = userEvent.setup()
    render(<Plans />)
    expect(card(/Organisation/)).toBeDisabled()
    await user.click(card(/Organisation/))
    expect(card(/Organisation/)).not.toBeChecked()
  })

  it('marks selection with a 2px accent border and tint, the border width being constant', () => {
    render(<Plans />)
    for (const el of screen.getAllByRole('radio')) {
      expect(el).toHaveClass(
        'border-2',
        'border-input',
        'data-[state=checked]:border-accent-text',
        'data-[state=checked]:bg-accent-subtle/40',
      )
    }
  })

  it('also marks selection with a check in a box every card reserves', () => {
    render(<Plans />)
    const box = (el: HTMLElement): Element => el.querySelector('[data-slot="indicator"]')!
    for (const el of screen.getAllByRole('radio')) {
      expect(box(el)).toHaveClass('size-5', 'shrink-0')
      expect(box(el)).toHaveAttribute('aria-hidden', 'true')
    }
    expect(box(card(/Solo/)).querySelector('svg.lucide-check')).toBeInTheDocument()
    expect(box(card(/Team/)).querySelector('svg')).toBeNull()
  })

  it('draws only the slots it is given, the icon hidden from assistive tech', () => {
    render(<Plans />)
    expect(card(/Solo/).querySelector('[data-slot="icon"]')).toHaveAttribute('aria-hidden', 'true')
    expect(card(/Team/).querySelector('[data-slot="icon"]')).toBeNull()
    expect(card(/Organisation/).querySelector('[data-slot="description"]')).toBeNull()
  })

  it.each([null, false])('draws no icon or description box for %s', (empty) => {
    render(
      <RadioGroup aria-label="Plan">
        <ChoiceCard value="a" title="A" icon={empty} description={empty} />
      </RadioGroup>,
    )
    expect(card(/A/).querySelector('[data-slot="icon"], [data-slot="description"]')).toBeNull()
  })

  it('takes a hover fill only while it can be picked', () => {
    render(<Plans />)
    const fills = card(/Team/)
      .className.split(' ')
      .filter((c) => c.includes('hover:bg-'))
    expect(fills).toEqual([
      '[@media(hover:hover)]:data-[state=unchecked]:enabled:hover:bg-surface-raised/50',
    ])
  })

  it('holds phrasing content only, as a button must', () => {
    render(<Plans />)
    for (const el of screen.getAllByRole('radio')) {
      expect(el.querySelector('div, p, h1, h2, h3, h4')).toBeNull()
    }
  })

  it('takes node slots, className, native props and a ref', () => {
    const ref = React.createRef<HTMLButtonElement>()
    render(
      <RadioGroup aria-label="Plan">
        <ChoiceCard
          ref={ref}
          value="a"
          title={<em>Rich</em>}
          className="p-6"
          data-testid="choice"
        />
      </RadioGroup>,
    )
    const el = screen.getByTestId('choice')
    expect(ref.current).toBe(el)
    expect(el).toHaveClass('p-6')
    expect(el).not.toHaveClass('p-4')
    expect(within(el).getByText('Rich').tagName).toBe('EM')
  })

  it('has no axe violations', async () => {
    const { container } = render(<Plans />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
