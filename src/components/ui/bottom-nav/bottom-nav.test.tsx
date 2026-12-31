import * as React from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BottomNav, BottomNavItem } from './bottom-nav'

describe('BottomNav', () => {
  it('renders a navigation landmark named "Main navigation" by default', () => {
    render(<BottomNav>items</BottomNav>)
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toHaveTextContent('items')
  })

  it('takes a custom accessible name', () => {
    render(<BottomNav aria-label="Sections" />)
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  })

  it('is fixed to the bottom edge and hidden at md and up', () => {
    render(<BottomNav />)
    expect(screen.getByRole('navigation')).toHaveClass(
      'fixed',
      'inset-x-0',
      'bottom-0',
      'md:hidden',
    )
  })

  it('is 64px tall plus the bottom safe-area inset, which it pads', () => {
    render(<BottomNav />)
    expect(screen.getByRole('navigation')).toHaveClass(
      'h-[calc(4rem+env(safe-area-inset-bottom))]',
      'pb-[env(safe-area-inset-bottom)]',
    )
  })

  it('merges className and passes native props through', () => {
    render(<BottomNav className="custom" data-testid="bar" id="tabs" />)
    const nav = screen.getByTestId('bar')
    expect(nav).toHaveClass('custom', 'fixed')
    expect(nav).toHaveAttribute('id', 'tabs')
  })

  it('forwards its ref to the nav element', () => {
    const ref = React.createRef<HTMLElement>()
    render(<BottomNav ref={ref} />)
    expect(ref.current).toBe(screen.getByRole('navigation'))
  })
})

describe('BottomNavItem', () => {
  it('renders a link named by its label with the icon hidden from assistive tech', () => {
    render(<BottomNavItem icon={<svg data-testid="icon" />} label="Goals" href="/goals" />)
    const link = screen.getByRole('link', { name: 'Goals' })
    expect(link).toHaveAttribute('href', '/goals')
    expect(screen.getByTestId('icon').parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it('stacks the icon over the label', () => {
    render(<BottomNavItem icon={<svg />} label="Goals" href="/goals" />)
    expect(screen.getByRole('link')).toHaveClass('flex-col')
  })

  it('is at least a 44px target', () => {
    render(<BottomNavItem icon={<svg />} label="Goals" href="/goals" />)
    expect(screen.getByRole('link')).toHaveClass('min-h-11', 'min-w-[44px]')
  })

  it('marks the current item with aria-current="page"', () => {
    render(<BottomNavItem icon={<svg />} label="Goals" href="/goals" isActive />)
    expect(screen.getByRole('link')).toHaveAttribute('aria-current', 'page')
  })

  it('sets no aria-current when not current', () => {
    render(<BottomNavItem icon={<svg />} label="Goals" href="/goals" />)
    expect(screen.getByRole('link')).not.toHaveAttribute('aria-current')
  })

  it('colours the current item with full tokens, the others muted', () => {
    const { rerender } = render(
      <BottomNavItem icon={<svg data-testid="icon" />} label="Goals" href="/goals" isActive />,
    )
    expect(screen.getByRole('link')).toHaveClass('text-foreground')
    expect(screen.getByTestId('icon').parentElement).toHaveClass(
      'bg-accent',
      'text-accent-foreground',
    )
    rerender(<BottomNavItem icon={<svg data-testid="icon" />} label="Goals" href="/goals" />)
    expect(screen.getByRole('link')).toHaveClass('text-muted-foreground')
    expect(screen.getByTestId('icon').parentElement).not.toHaveClass('bg-accent')
  })

  it('only transitions colour under motion-safe', () => {
    render(<BottomNavItem icon={<svg />} label="Goals" href="/goals" />)
    const link = screen.getByRole('link')
    expect(link).toHaveClass('motion-safe:transition-colors')
    expect(link).not.toHaveClass('transition-colors')
  })

  it('merges className and passes native props through', () => {
    const onClick = vi.fn()
    render(
      <BottomNavItem
        icon={<svg />}
        label="Goals"
        href="/goals"
        className="custom"
        onClick={onClick}
        data-testid="item"
      />,
    )
    const link = screen.getByTestId('item')
    expect(link).toHaveClass('custom', 'flex-col')
    fireEvent.click(link)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('forwards its ref to the anchor', () => {
    const ref = React.createRef<HTMLAnchorElement>()
    render(<BottomNavItem ref={ref} icon={<svg />} label="Goals" href="/goals" />)
    expect(ref.current).toBe(screen.getByRole('link'))
  })

  it('renders the consumer element with asChild, injecting icon and label', () => {
    const onClick = vi.fn()
    render(
      <BottomNavItem asChild icon={<svg data-testid="icon" />} label="More" isActive>
        <button type="button" onClick={onClick} />
      </BottomNavItem>,
    )
    const button = screen.getByRole('button', { name: 'More' })
    expect(button).toHaveAttribute('aria-current', 'page')
    expect(button).toHaveClass('flex-col')
    expect(button).toContainElement(screen.getByTestId('icon'))
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('accepts a button ref with asChild, and rejects children without it', () => {
    const ref = React.createRef<HTMLButtonElement>()
    render(
      <BottomNavItem asChild ref={ref} icon={<svg />} label="More">
        <button type="button" />
      </BottomNavItem>,
    )
    expect(ref.current).toBe(screen.getByRole('button'))
    const dropped = (
      // @ts-expect-error children are only rendered with asChild
      <BottomNavItem icon={<svg />} label="x" href="/x">
        <i />
      </BottomNavItem>
    )
    expect(dropped).toBeTruthy()
  })
})
