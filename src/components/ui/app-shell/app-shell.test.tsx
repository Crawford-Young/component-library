import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppShell } from './app-shell'

describe('AppShell', () => {
  it('renders sidebar, topbar and children', () => {
    render(
      <AppShell
        sidebar={<nav data-testid="sidebar">nav</nav>}
        topbar={<header data-testid="topbar">top</header>}
      >
        <main data-testid="content">content</main>
      </AppShell>,
    )
    expect(screen.getByTestId('sidebar')).toBeInTheDocument()
    expect(screen.getByTestId('topbar')).toBeInTheDocument()
    expect(screen.getByTestId('content')).toBeInTheDocument()
  })

  it('merges custom className', () => {
    const { container } = render(
      <AppShell sidebar={<div />} topbar={<div />} className="custom">
        <div />
      </AppShell>,
    )
    expect(container.firstChild).toHaveClass('custom')
  })

  it('makes the scrolling main keyboard-focusable (#568)', () => {
    render(
      <AppShell sidebar={<div />} topbar={<div />}>
        <p>static content</p>
      </AppShell>,
    )
    expect(screen.getByRole('main')).toHaveAttribute('tabindex', '0')
  })

  describe('without bottomNav', () => {
    it('keeps the sidebar a direct child of the shell and the main unpadded', () => {
      const { container } = render(
        <AppShell sidebar={<aside data-testid="sidebar" />} topbar={<div />}>
          <p>content</p>
        </AppShell>,
      )
      expect(screen.getByTestId('sidebar').parentElement).toBe(container.firstChild)
      expect(container.firstChild).toHaveClass('h-screen')
      expect(screen.getByRole('main').className).not.toContain('safe-area-inset-bottom')
    })

    it.each([null, false])('treats bottomNav={%s} as absent, keeping the rail', (bottomNav) => {
      const { container } = render(
        <AppShell sidebar={<aside data-testid="sidebar" />} topbar={<div />} bottomNav={bottomNav}>
          <p>content</p>
        </AppShell>,
      )
      expect(screen.getByTestId('sidebar').parentElement).toBe(container.firstChild)
      expect(container.firstChild).toHaveClass('h-screen')
      expect(screen.getByRole('main').className).not.toContain('safe-area-inset-bottom')
    })
  })

  describe('with bottomNav (#245)', () => {
    function renderWithBottomNav(className?: string) {
      return render(
        <AppShell
          sidebar={<aside data-testid="sidebar" />}
          topbar={<div />}
          bottomNav={<nav aria-label="Tabs" data-testid="bottom-nav" />}
          className={className}
        >
          <p>content</p>
        </AppShell>,
      )
    }

    it('renders the bottom nav', () => {
      renderWithBottomNav()
      expect(screen.getByTestId('bottom-nav')).toBeInTheDocument()
    })

    it('hides the sidebar rail below md and keeps its layout at md and up', () => {
      renderWithBottomNav()
      const wrapper = screen.getByTestId('sidebar').parentElement
      expect(wrapper).toHaveClass('hidden', 'md:contents')
    })

    it('pads the main below md by the bar height plus the bottom safe-area inset', () => {
      renderWithBottomNav()
      const main = screen.getByRole('main')
      expect(main).toHaveClass('pb-[calc(4rem+env(safe-area-inset-bottom))]', 'md:pb-0')
    })

    it('sizes the shell to the dynamic viewport below md, the full screen at md and up', () => {
      const { container } = renderWithBottomNav('custom')
      expect(container.firstChild).toHaveClass('h-screen', 'max-md:h-dvh', 'custom')
      expect(container.firstChild).not.toHaveClass('md:h-screen')
    })

    it('lets a consumer h-full beat the full-screen height at md and up', () => {
      const { container } = renderWithBottomNav('h-full')
      expect(container.firstChild).toHaveClass('h-full', 'max-md:h-dvh')
      expect(container.firstChild).not.toHaveClass('h-screen')
    })

    it.each(['', 0])('treats bottomNav={%j} as absent, keeping the rail', (bottomNav) => {
      const { container } = render(
        <AppShell sidebar={<aside data-testid="sidebar" />} topbar={<div />} bottomNav={bottomNav}>
          <p>content</p>
        </AppShell>,
      )
      expect(screen.getByTestId('sidebar').parentElement).toBe(container.firstChild)
      expect(container.firstChild).not.toHaveClass('max-md:h-dvh')
    })
  })
})
