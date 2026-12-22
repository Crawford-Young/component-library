import * as React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MobileNav,
  MobileNavContent,
  MobileNavItem,
  MobileNavTrigger,
  type MobileNavContentProps,
  type MobileNavProps,
} from './mobile-nav'

/** Tailwind's `md`, the width the menu is hidden from. */
const DESKTOP_QUERY = '(min-width: 48rem)'

interface Viewport {
  /** Crosses the breakpoint, as a rotated tablet does. */
  readonly setDesktop: (isDesktop: boolean) => void
  /** Listeners still subscribed to the breakpoint. */
  readonly listenerCount: () => number
}

/** A phone viewport by default: happy-dom's own window is 1024px wide. */
function mockViewport(initiallyDesktop = false): Viewport {
  let isDesktop = initiallyDesktop
  const listeners = new Set<(event: { readonly matches: boolean }) => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === DESKTOP_QUERY && isDesktop
    },
    addEventListener: (_: string, listener: (event: { matches: boolean }) => void) => {
      if (query === DESKTOP_QUERY) listeners.add(listener)
    },
    removeEventListener: (_: string, listener: (event: { matches: boolean }) => void) => {
      listeners.delete(listener)
    },
  }))
  return {
    setDesktop: (next) => {
      isDesktop = next
      listeners.forEach((listener) => listener({ matches: next }))
    },
    listenerCount: () => listeners.size,
  }
}

function TestNav({
  content,
  ...props
}: Omit<MobileNavProps, 'children'> & {
  readonly content?: Omit<MobileNavContentProps, 'children'>
}): React.JSX.Element {
  return (
    <MobileNav {...props}>
      <MobileNavTrigger />
      <MobileNavContent {...content}>
        <MobileNavItem href="#home" isActive>
          Home
        </MobileNavItem>
        <MobileNavItem href="#projects">Projects</MobileNavItem>
      </MobileNavContent>
    </MobileNav>
  )
}

const queryMenu = (): HTMLElement | null => screen.queryByRole('dialog')
/** The trigger is hidden from assistive tech while the menu covers it. */
const getTrigger = (): HTMLElement =>
  screen.getByRole('button', { name: 'Open menu', hidden: true })

let viewport: Viewport

beforeEach(() => {
  viewport = mockViewport()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('MobileNavTrigger', () => {
  it('is a labelled 44px button, collapsed at first and hidden at md and up', () => {
    render(<TestNav />)
    const trigger = getTrigger()
    expect(trigger).toHaveAttribute('type', 'button')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveClass('size-11', 'md:hidden')
    expect(queryMenu()).not.toBeInTheDocument()
  })

  it('takes a custom label, icon, className, native props and ref', () => {
    const ref = React.createRef<HTMLButtonElement>()
    render(
      <MobileNav>
        <MobileNavTrigger ref={ref} aria-label="Ouvrir" className="custom" data-testid="t">
          <svg data-testid="icon" />
        </MobileNavTrigger>
      </MobileNav>,
    )
    const trigger = screen.getByRole('button', { name: 'Ouvrir' })
    expect(ref.current).toBe(trigger)
    expect(trigger).toHaveClass('custom', 'size-11')
    expect(trigger).toHaveAttribute('data-testid', 't')
    expect(trigger.querySelectorAll('svg')).toHaveLength(1)
    expect(trigger).toContainElement(screen.getByTestId('icon'))
  })
})

describe('MobileNav', () => {
  it('opens from the trigger, which reports it as expanded', async () => {
    const user = userEvent.setup()
    render(<TestNav />)
    await user.click(getTrigger())
    expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument()
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes from the close button and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    render(<TestNav />)
    await user.click(getTrigger())
    const close = screen.getByRole('button', { name: 'Close menu' })
    expect(close).toHaveClass('size-11')
    await user.click(close)
    expect(queryMenu()).not.toBeInTheDocument()
    expect(getTrigger()).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(getTrigger()).toHaveFocus())
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    render(<TestNav />)
    await user.click(getTrigger())
    await user.keyboard('{Escape}')
    expect(queryMenu()).not.toBeInTheDocument()
    await waitFor(() => expect(getTrigger()).toHaveFocus())
  })

  it('starts open with defaultOpen and reports every change', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<TestNav defaultOpen onOpenChange={onOpenChange} />)
    expect(queryMenu()).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(onOpenChange.mock.calls).toEqual([[false]])
    await user.click(getTrigger())
    expect(onOpenChange.mock.calls).toEqual([[false], [true]])
  })

  it('leaves the state to the consumer when controlled', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const { rerender } = render(<TestNav open={false} onOpenChange={onOpenChange} />)
    await user.click(getTrigger())
    expect(onOpenChange.mock.calls).toEqual([[true]])
    expect(queryMenu()).not.toBeInTheDocument()
    rerender(<TestNav open onOpenChange={onOpenChange} />)
    expect(queryMenu()).toBeInTheDocument()
  })

  it('closes for good when the viewport grows past the breakpoint', () => {
    const onOpenChange = vi.fn()
    render(<TestNav defaultOpen onOpenChange={onOpenChange} />)
    act(() => viewport.setDesktop(true))
    expect(queryMenu()).not.toBeInTheDocument()
    expect(onOpenChange.mock.calls).toEqual([[false]])
    act(() => viewport.setDesktop(false))
    expect(queryMenu()).not.toBeInTheDocument()
  })

  it('stays open when the viewport changes and is still narrow', () => {
    render(<TestNav defaultOpen />)
    act(() => viewport.setDesktop(false))
    expect(queryMenu()).toBeInTheDocument()
  })

  it('closes when it is opened on a viewport already past the breakpoint', () => {
    viewport = mockViewport(true)
    const onOpenChange = vi.fn()
    render(<TestNav defaultOpen onOpenChange={onOpenChange} />)
    expect(queryMenu()).not.toBeInTheDocument()
    expect(onOpenChange.mock.calls).toEqual([[false]])
  })

  it('closes on Back or Forward, which change the page without a click in the menu', () => {
    render(<TestNav defaultOpen />)
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(queryMenu()).not.toBeInTheDocument()
  })

  it('listens to the viewport and the history only while it is open', () => {
    const onOpenChange = vi.fn()
    const { unmount } = render(<TestNav onOpenChange={onOpenChange} />)
    expect(viewport.listenerCount()).toBe(0)
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(onOpenChange).not.toHaveBeenCalled()
    fireEvent.click(getTrigger())
    expect(viewport.listenerCount()).toBe(1)
    unmount()
    expect(viewport.listenerCount()).toBe(0)
  })

  it('works where window.matchMedia does not exist (jsdom)', async () => {
    vi.stubGlobal('matchMedia', undefined)
    const user = userEvent.setup()
    render(<TestNav />)
    await user.click(getTrigger())
    expect(queryMenu()).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(queryMenu()).not.toBeInTheDocument()
  })

  it('renders on the server, closed, without a browser API', () => {
    vi.stubGlobal('window', undefined)
    const markup = renderToString(<TestNav />)
    expect(markup).toContain('aria-label="Open menu"')
    expect(markup).not.toContain('role="dialog"')
  })
})

describe('MobileNavContent', () => {
  it('puts the links in a navigation landmark', () => {
    render(<TestNav defaultOpen />)
    const nav = screen.getByRole('navigation')
    expect(nav).toContainElement(screen.getByRole('link', { name: 'Home' }))
    expect(nav).not.toContainElement(screen.getByRole('button', { name: 'Close menu' }))
  })

  it('covers the viewport, clear of the safe areas, with a list that scrolls', () => {
    render(<TestNav defaultOpen />)
    expect(screen.getByRole('dialog')).toHaveClass(
      'fixed',
      'inset-0',
      'md:hidden',
      'pt-[env(safe-area-inset-top)]',
      'pr-[env(safe-area-inset-right)]',
      'pl-[env(safe-area-inset-left)]',
    )
    expect(screen.getByRole('navigation')).toHaveClass(
      'min-h-0',
      'overflow-y-auto',
      'pb-[calc(0.5rem+env(safe-area-inset-bottom))]',
    )
  })

  it('names the dialog with the title slot and takes a custom close label', () => {
    render(
      <TestNav
        defaultOpen
        content={{ title: <span data-testid="brand">Acme</span>, closeLabel: 'Fermer' }}
      />,
    )
    const menu = screen.getByRole('dialog', { name: 'Acme' })
    expect(menu).toContainElement(screen.getByTestId('brand'))
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeInTheDocument()
  })

  it('merges className, passes native props through and forwards its ref', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <MobileNav defaultOpen>
        <MobileNavContent ref={ref} className="custom" id="site-menu" />
      </MobileNav>,
    )
    const menu = screen.getByRole('dialog')
    expect(ref.current).toBe(menu)
    expect(menu).toHaveClass('custom', 'fixed')
    expect(menu).toHaveAttribute('id', 'site-menu')
  })

  it('returns focus without scrolling, so an in-page link keeps its place', async () => {
    const user = userEvent.setup()
    render(<TestNav defaultOpen />)
    const focus = vi.spyOn(getTrigger(), 'focus')
    await user.click(screen.getByRole('link', { name: 'Projects' }))
    await waitFor(() => expect(getTrigger()).toHaveFocus())
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]])
  })

  it('lets onCloseAutoFocus send focus elsewhere', async () => {
    const user = userEvent.setup()
    const onCloseAutoFocus = vi.fn((event: Event) => event.preventDefault())
    render(<TestNav defaultOpen content={{ onCloseAutoFocus }} />)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(onCloseAutoFocus).toHaveBeenCalledOnce())
    expect(getTrigger()).not.toHaveFocus()
  })

  it('opens without a console warning', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    render(<TestNav defaultOpen />)
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('MobileNavItem', () => {
  it('is a link of at least 44px, with only the current page marked', () => {
    render(<TestNav defaultOpen />)
    const home = screen.getByRole('link', { name: 'Home' })
    const projects = screen.getByRole('link', { name: 'Projects' })
    expect(home).toHaveAttribute('aria-current', 'page')
    expect(projects).not.toHaveAttribute('aria-current')
    expect(projects).toHaveAttribute('href', '#projects')
    expect(projects).toHaveClass('min-h-12')
  })

  it('is a plain link outside a menu, such as a list the header shares', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <MobileNavItem href="#a" onClick={onClick}>
        A
      </MobileNavItem>,
    )
    await user.click(screen.getByRole('link', { name: 'A' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('closes the menu when chosen, after the consumer onClick', async () => {
    const user = userEvent.setup()
    const calls: string[] = []
    render(
      <MobileNav defaultOpen onOpenChange={(open) => calls.push(`open ${String(open)}`)}>
        <MobileNavTrigger />
        <MobileNavContent>
          <MobileNavItem href="#a" onClick={() => calls.push('click')}>
            A
          </MobileNavItem>
        </MobileNavContent>
      </MobileNav>,
    )
    await user.click(screen.getByRole('link', { name: 'A' }))
    expect(calls).toEqual(['click', 'open false'])
    expect(queryMenu()).not.toBeInTheDocument()
    await waitFor(() => expect(getTrigger()).toHaveFocus())
  })

  it("renders the consumer's link with asChild and closes even when its handler routes itself", async () => {
    const user = userEvent.setup()
    const navigate = vi.fn()
    const ref = React.createRef<HTMLAnchorElement>()
    render(
      <MobileNav defaultOpen>
        <MobileNavContent>
          <MobileNavItem asChild isActive ref={ref} className="custom">
            <a
              href="/about"
              data-router-link=""
              onClick={(event) => {
                event.preventDefault()
                navigate('/about')
              }}
            >
              About
            </a>
          </MobileNavItem>
        </MobileNavContent>
      </MobileNav>,
    )
    const link = screen.getByRole('link', { name: 'About' })
    expect(ref.current).toBe(link)
    expect(link).toHaveAttribute('data-router-link')
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(link).toHaveClass('custom', 'min-h-12')
    await user.click(link)
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/about')
    expect(queryMenu()).not.toBeInTheDocument()
  })
})
