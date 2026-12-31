import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet'

function TestSheet({ side }: { side?: 'top' | 'right' | 'bottom' | 'left' }) {
  return (
    <Sheet>
      <SheetTrigger>Open {side ?? 'right'}</SheetTrigger>
      <SheetContent side={side}>
        <SheetHeader>
          <SheetTitle>Sheet title</SheetTitle>
          <SheetDescription>Sheet description</SheetDescription>
        </SheetHeader>
        <SheetFooter>
          <SheetClose>Dismiss</SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

describe('Sheet', () => {
  it('renders trigger', () => {
    render(<TestSheet />)
    expect(screen.getByText('Open right')).toBeInTheDocument()
  })

  it('is closed by default', () => {
    render(<TestSheet />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens when trigger is clicked', async () => {
    const user = userEvent.setup()
    render(<TestSheet />)
    await user.click(screen.getByText('Open right'))
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument())
  })

  it('publishes its surface for opaque children (a pinned DataTable column)', async () => {
    const user = userEvent.setup()
    render(<TestSheet />)
    await user.click(screen.getByText('Open right'))
    expect(await screen.findByRole('dialog')).toHaveClass(
      'bg-surface',
      '[--panel-surface:var(--surface)]',
    )
  })

  it('shows title and description when open', async () => {
    const user = userEvent.setup()
    render(<TestSheet />)
    await user.click(screen.getByText('Open right'))
    await waitFor(() => {
      expect(screen.getByText('Sheet title')).toBeInTheDocument()
      expect(screen.getByText('Sheet description')).toBeInTheDocument()
    })
  })

  it('closes when SheetClose is clicked', async () => {
    const user = userEvent.setup()
    render(<TestSheet />)
    await user.click(screen.getByText('Open right'))
    await waitFor(() => screen.getByRole('dialog'))
    await user.click(screen.getByText('Dismiss'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it.each(['top', 'right', 'bottom', 'left'] as const)(
    'applies correct dimension classes for side=%s',
    async (side) => {
      const user = userEvent.setup()
      render(<TestSheet side={side} />)
      await user.click(screen.getByText(`Open ${side}`))
      await waitFor(() => {
        const dialog = screen.getByRole('dialog')
        if (side === 'right' || side === 'left') {
          expect(dialog.className).toContain('max-w-sm')
          expect(dialog.className).toContain('h-full')
        } else {
          expect(dialog.className).toContain('inset-x-0')
          expect(dialog.className).toContain('h-[max(33.333%,min(12rem,100dvh))]')
        }
      })
    },
  )
})

describe('SheetHeader', () => {
  it('renders children', () => {
    render(<SheetHeader>header</SheetHeader>)
    expect(screen.getByText('header')).toBeInTheDocument()
  })

  it('forwards ref', () => {
    const ref = { current: null as HTMLDivElement | null }
    render(<SheetHeader ref={ref} />)
    expect(ref.current).toBeInstanceOf(HTMLDivElement)
  })
})

describe('SheetFooter', () => {
  it('renders children', () => {
    render(<SheetFooter>footer</SheetFooter>)
    expect(screen.getByText('footer')).toBeInTheDocument()
  })
})

describe('Sheet overlay colour (#649)', () => {
  it('dims with the overlay token', () => {
    render(
      <Sheet defaultOpen>
        <SheetContent>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
        </SheetContent>
      </Sheet>,
    )
    expect(document.querySelector('.fixed.inset-0')).toHaveClass('bg-overlay/60')
  })
})

describe('SheetFooter phone spacing', () => {
  it('spaces stacked buttons below sm and keeps the desktop row classes', () => {
    render(<SheetFooter>gap footer</SheetFooter>)
    expect(screen.getByText('gap footer')).toHaveClass(
      'gap-y-2',
      'flex-col-reverse',
      'sm:flex-row',
      'sm:justify-end',
      'sm:space-x-2',
    )
  })

  it('lets a consumer gap replace the default at every width', () => {
    render(<SheetFooter className="gap-4">own gap</SheetFooter>)
    expect(screen.getByText('own gap')).toHaveClass('gap-4')
    expect(screen.getByText('own gap')).not.toHaveClass('gap-y-2')
  })
})
