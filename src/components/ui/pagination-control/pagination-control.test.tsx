import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PaginationControl } from './pagination-control'

describe('PaginationControl', () => {
  it('renders page buttons for all pages when totalPages ≤ 7', () => {
    render(<PaginationControl page={1} totalPages={5} onPageChange={() => {}} />)
    expect(screen.getByLabelText('Go to page 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 5')).toBeInTheDocument()
  })

  it('marks current page with aria-current="page"', () => {
    render(<PaginationControl page={3} totalPages={5} onPageChange={() => {}} />)
    expect(screen.getByLabelText('Go to page 3')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByLabelText('Go to page 1')).not.toHaveAttribute('aria-current')
  })

  it('calls onPageChange with correct page when a page button is clicked', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    render(<PaginationControl page={1} totalPages={5} onPageChange={onPageChange} />)
    await user.click(screen.getByLabelText('Go to page 3'))
    expect(onPageChange).toHaveBeenCalledWith(3)
  })

  it('calls onPageChange(page - 1) when prev button is clicked', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    render(<PaginationControl page={3} totalPages={5} onPageChange={onPageChange} />)
    await user.click(screen.getByLabelText('Go to previous page'))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it('calls onPageChange(page + 1) when next button is clicked', async () => {
    const user = userEvent.setup()
    const onPageChange = vi.fn()
    render(<PaginationControl page={3} totalPages={5} onPageChange={onPageChange} />)
    await user.click(screen.getByLabelText('Go to next page'))
    expect(onPageChange).toHaveBeenCalledWith(4)
  })

  it('disables prev button on first page', () => {
    render(<PaginationControl page={1} totalPages={5} onPageChange={() => {}} />)
    expect(screen.getByLabelText('Go to previous page')).toBeDisabled()
  })

  it('disables next button on last page', () => {
    render(<PaginationControl page={5} totalPages={5} onPageChange={() => {}} />)
    expect(screen.getByLabelText('Go to next page')).toBeDisabled()
  })

  it('shows ellipsis when page count > 7', () => {
    render(<PaginationControl page={5} totalPages={20} onPageChange={() => {}} />)
    expect(screen.getByLabelText('Go to page 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 20')).toBeInTheDocument()
    expect(screen.getAllByRole('img', { hidden: true })).toBeDefined()
  })

  it('shows page 2 directly after page 1 with no left ellipsis when near start', () => {
    // page=2, totalPages=20: left=max(2,1)=2, 2>2 is false → no left ellipsis
    render(<PaginationControl page={2} totalPages={20} onPageChange={() => {}} />)
    expect(screen.getByLabelText('Go to page 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 2')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 3')).toBeInTheDocument()
  })

  it('shows page 19 directly before page 20 with no right ellipsis when near end', () => {
    // page=19, totalPages=20: right=min(19,20)=19, 19<19 is false → no right ellipsis
    render(<PaginationControl page={19} totalPages={20} onPageChange={() => {}} />)
    expect(screen.getByLabelText('Go to page 20')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 19')).toBeInTheDocument()
    expect(screen.getByLabelText('Go to page 18')).toBeInTheDocument()
  })

  it('shows info label when pageSize and totalItems are provided', () => {
    render(
      <PaginationControl
        page={2}
        totalPages={5}
        onPageChange={() => {}}
        pageSize={10}
        totalItems={50}
      />,
    )
    expect(screen.getByText('11–20 of 50')).toBeInTheDocument()
  })

  it('does not show info label when pageSize or totalItems are missing', () => {
    render(<PaginationControl page={1} totalPages={5} onPageChange={() => {}} pageSize={10} />)
    expect(screen.queryByText(/of/)).not.toBeInTheDocument()
  })

  it('caps rangeEnd at totalItems on the last page', () => {
    render(
      <PaginationControl
        page={3}
        totalPages={3}
        onPageChange={() => {}}
        pageSize={10}
        totalItems={25}
      />,
    )
    expect(screen.getByText('21–25 of 25')).toBeInTheDocument()
  })

  it('forwards className to the nav element', () => {
    render(
      <PaginationControl
        page={1}
        totalPages={3}
        onPageChange={() => {}}
        className="custom-class"
      />,
    )
    expect(screen.getByRole('navigation')).toHaveClass('custom-class')
  })

  it('sets type="button" on every navigation and page button', () => {
    render(<PaginationControl page={2} totalPages={5} onPageChange={() => {}} />)
    const buttons = screen.getAllByRole('button')
    expect(buttons.length).toBe(7)
    for (const button of buttons) {
      expect(button).toHaveAttribute('type', 'button')
    }
  })

  it('sets page numbers and the range in tabular figures (#649)', () => {
    render(
      <PaginationControl
        page={1}
        totalPages={5}
        onPageChange={() => {}}
        pageSize={10}
        totalItems={50}
      />,
    )
    expect(screen.getByLabelText('Go to page 1')).toHaveClass('tabular-nums')
    expect(screen.getByText('1–10 of 50')).toHaveClass('tabular-nums')
  })
})

describe('PaginationControl at its ends', () => {
  function Demo({ start }: { readonly start: number }): React.JSX.Element {
    const [page, setPage] = React.useState(start)
    return <PaginationControl page={page} totalPages={3} onPageChange={setPage} />
  }

  it.each([
    { name: 'Go to next page', start: 2, end: 3 },
    { name: 'Go to previous page', start: 2, end: 1 },
  ])('keeps focus on "$name" when it has nowhere to go', async ({ name, start, end }) => {
    const user = userEvent.setup()
    render(<Demo start={start} />)
    const button = screen.getByRole('button', { name })
    button.focus()
    await user.keyboard('{Enter}')
    expect(button).toHaveFocus()
    expect(button).toBeEnabled()
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveClass('aria-disabled:opacity-50', 'aria-disabled:pointer-events-none')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: `Go to page ${end}` })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await user.tab()
    expect(button).toBeDisabled()
    expect(button).not.toHaveAttribute('aria-disabled')
  })
})
