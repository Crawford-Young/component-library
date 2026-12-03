import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FilterChip, type FilterChipProps } from './filter-chip'

describe('FilterChip', () => {
  it('renders label', () => {
    render(<FilterChip label="Active" isSelected={false} onClick={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Active' })).toBeInTheDocument()
  })

  it('applies selected styles when isSelected=true', () => {
    render(<FilterChip label="Active" isSelected onClick={vi.fn()} />)
    expect(screen.getByRole('button').className).toContain('bg-accent')
  })

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<FilterChip label="Active" isSelected={false} onClick={onClick} />)
    await user.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('passes the click event to onClick', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<FilterChip label="Active" isSelected={false} onClick={onClick} />)
    await user.click(screen.getByRole('button'))
    expect(onClick.mock.calls[0][0]).toHaveProperty('type', 'click')
  })

  it('forwards its ref to the button', () => {
    const ref = React.createRef<HTMLButtonElement>()
    render(<FilterChip ref={ref} label="Active" isSelected={false} />)
    expect(ref.current).toBeInstanceOf(HTMLButtonElement)
  })

  it('passes native button props through', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <FilterChip
        label="Active"
        isSelected={false}
        onClick={onClick}
        disabled
        data-testid="chip"
        aria-describedby="hint"
      />,
    )
    const chip = screen.getByTestId('chip')
    expect(chip).toBeDisabled()
    expect(chip).toHaveAttribute('aria-describedby', 'hint')
    await user.click(chip)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('is never a submit button and aria-pressed always follows isSelected', () => {
    render(<FilterChip label="Active" isSelected type="submit" aria-pressed="mixed" />)
    const chip = screen.getByRole('button')
    expect(chip).toHaveAttribute('type', 'button')
    expect(chip).toHaveAttribute('aria-pressed', 'true')
  })

  it('does not accept children (the label is the content)', () => {
    const props: FilterChipProps = {
      label: 'Active',
      isSelected: false,
      // @ts-expect-error children are omitted from FilterChipProps
      children: 'ignored',
    }
    render(<FilterChip {...props} />)
    expect(screen.getByRole('button')).toHaveTextContent('Active')
  })

  it('sets aria-pressed based on isSelected', () => {
    render(<FilterChip label="Active" isSelected onClick={vi.fn()} />)
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
  })
})
