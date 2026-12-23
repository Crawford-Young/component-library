import * as React from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  MobileNav,
  MobileNavClose,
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

/** Radix hands focus back in a timer after the menu has unmounted. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20))

/** happy-dom has no CSS animations: gives the menu and its overlay one that never ends. */
function animateMenu(): void {
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    return new Proxy(real(element, pseudo), {
      // Live, like the real object: Radix compares the name before and after closing.
      get: (styles, key) =>
        key === 'animationName' && element.hasAttribute('data-state')
          ? `menu-${element.getAttribute('data-state')!}`
          : Reflect.get(styles, key),
    })
  })
}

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

  it('closes on Back or Forward, which change the page without a click in the menu', async () => {
    render(<TestNav defaultOpen />)
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(queryMenu()).not.toBeInTheDocument()
    await waitFor(() => expect(getTrigger()).toHaveFocus())
  })

  it('listens to the history only while it is open, and to nothing once unmounted', () => {
    const onOpenChange = vi.fn()
    const { unmount } = render(<TestNav onOpenChange={onOpenChange} />)
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(onOpenChange).not.toHaveBeenCalled()
    fireEvent.click(getTrigger())
    unmount()
    expect(viewport.listenerCount()).toBe(0)
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(onOpenChange.mock.calls).toEqual([[true]])
  })

  it('keeps a closing menu on a phone until its exit animation ends', async () => {
    animateMenu()
    render(<TestNav defaultOpen />)
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }))
    await act(settle)
    expect(queryMenu()).toHaveAttribute('data-state', 'closed')
  })

  it('unmounts when the viewport passes the breakpoint before the exit animation starts', async () => {
    // `md:hidden` stops the animation there, so the end Radix waits for never comes.
    animateMenu()
    render(<TestNav defaultOpen />)
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }))
    act(() => viewport.setDesktop(true))
    await act(settle)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body).not.toHaveAttribute('data-scroll-locked')
    act(() => viewport.setDesktop(false))
    expect(queryMenu()).not.toBeInTheDocument()
  })

  it('asks a parent that keeps it open only once per crossing, and does not lock the page', () => {
    const onOpenChange = vi.fn()
    function StuckOpen(): React.JSX.Element {
      const [count, setCount] = React.useState(0)
      return (
        <TestNav
          open
          // A new function each render, which itself renders the parent again.
          onOpenChange={(open) => {
            onOpenChange(open)
            if (count < 5) setCount(count + 1)
          }}
        />
      )
    }
    render(<StuckOpen />)
    act(() => viewport.setDesktop(true))
    expect(onOpenChange.mock.calls).toEqual([[false]])
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(document.body).not.toHaveAttribute('data-scroll-locked')
    act(() => viewport.setDesktop(false))
    expect(queryMenu()).toBeInTheDocument()
    act(() => viewport.setDesktop(true))
    expect(onOpenChange.mock.calls).toEqual([[false], [false]])
  })

  it('calls the latest onOpenChange', () => {
    const first = vi.fn()
    const latest = vi.fn()
    const { rerender } = render(<TestNav defaultOpen onOpenChange={first} />)
    rerender(<TestNav defaultOpen onOpenChange={latest} />)
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    expect(first).not.toHaveBeenCalled()
    expect(latest.mock.calls).toEqual([[false]])
  })

  it.each([
    ['MobileNavItem', MobileNavItem],
    ['MobileNavClose', MobileNavClose],
  ])('reports a double click on a %s, still there while the menu fades, once', (_, Part) => {
    animateMenu()
    const onOpenChange = vi.fn()
    render(
      <MobileNav defaultOpen onOpenChange={onOpenChange}>
        <MobileNavContent>
          <Part>Go</Part>
        </MobileNavContent>
      </MobileNav>,
    )
    const control = screen.getByText('Go')
    fireEvent.click(control)
    fireEvent.click(control)
    expect(control).toBeInTheDocument()
    expect(onOpenChange.mock.calls).toEqual([[false]])
  })

  it('asks again on the next click when the parent kept it open', () => {
    const onOpenChange = vi.fn()
    render(<TestNav open onOpenChange={onOpenChange} />)
    fireEvent.click(screen.getByRole('link', { name: 'Projects' }))
    fireEvent.click(screen.getByRole('link', { name: 'Projects' }))
    expect(onOpenChange.mock.calls).toEqual([[false], [false]])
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
    const nav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(nav).toContainElement(screen.getByRole('link', { name: 'Home' }))
    expect(nav).not.toContainElement(screen.getByRole('button', { name: 'Close menu' }))
  })

  it('names the landmark with navLabel; an aria-label, which the title would override, is a type error', () => {
    render(<TestNav defaultOpen content={{ navLabel: 'Hauptmenü' }} />)
    expect(screen.getByRole('navigation', { name: 'Hauptmenü' })).toBeInTheDocument()
    // @ts-expect-error the title names the dialog, and navLabel the landmark
    expect(<MobileNavContent aria-label="Site menu" />).toBeDefined()
  })

  it('puts actions beside the close button, outside the heading and the landmark', () => {
    render(<TestNav defaultOpen content={{ actions: <button type="button">Theme</button> }} />)
    const action = screen.getByRole('button', { name: 'Theme' })
    const close = screen.getByRole('button', { name: 'Close menu' })
    expect(action.nextElementSibling).toBe(close)
    expect(screen.getByRole('heading', { name: 'Menu' })).not.toContainElement(action)
    expect(screen.getByRole('navigation')).not.toContainElement(action)
    // Not on the action, which Enter pressed twice on the trigger would then run.
    expect(close).toHaveFocus()
  })

  it('lets onOpenAutoFocus choose the first focus', () => {
    render(
      <MobileNav defaultOpen>
        <MobileNavContent
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            screen.getByRole('link', { name: 'A' }).focus()
          }}
        >
          <MobileNavItem href="#a">A</MobileNavItem>
        </MobileNavContent>
      </MobileNav>,
    )
    expect(screen.getByRole('link', { name: 'A' })).toHaveFocus()
  })

  it('leaves room in the title for the focus ring of a link, which truncate would cut', () => {
    render(<TestNav defaultOpen />)
    expect(screen.getByRole('heading', { name: 'Menu' })).toHaveClass(
      'truncate',
      '-mx-2',
      '-my-1',
      'px-2',
      'py-1',
    )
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

  it('returns focus without scrolling the page back to the header', async () => {
    const user = userEvent.setup()
    render(<TestNav defaultOpen />)
    const focus = vi.spyOn(getTrigger(), 'focus')
    await user.keyboard('{Escape}')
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

  it('calls the consumer onBlur', () => {
    const onBlur = vi.fn()
    render(<TestNav defaultOpen content={{ onBlur }} />)
    act(() => screen.getByRole('link', { name: 'Projects' }).focus())
    expect(onBlur).toHaveBeenCalledOnce()
    expect(onBlur.mock.calls[0]![0]).toHaveProperty(
      'target',
      screen.getByRole('button', { name: 'Close menu' }),
    )
  })

  it('runs onCloseAutoFocus after a chosen link too', async () => {
    const onCloseAutoFocus = vi.fn((event: Event) => {
      event.preventDefault()
      getTrigger().focus()
    })
    render(<TestNav defaultOpen content={{ onCloseAutoFocus }} />)
    fireEvent.click(screen.getByRole('link', { name: 'Projects' }))
    await waitFor(() => expect(getTrigger()).toHaveFocus())
    expect(onCloseAutoFocus).toHaveBeenCalledOnce()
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
  })

  it.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
    'stays open on a click with %s, which opens or saves the link elsewhere',
    (modifier) => {
      const onOpenChange = vi.fn()
      render(<TestNav defaultOpen onOpenChange={onOpenChange} />)
      fireEvent.click(screen.getByRole('link', { name: 'Projects' }), { [modifier]: true })
      expect(queryMenu()).toBeInTheDocument()
      expect(onOpenChange).not.toHaveBeenCalled()
    },
  )

  it('stays open on a middle click', () => {
    render(<TestNav defaultOpen />)
    const link = screen.getByRole('link', { name: 'Projects' })
    link.dispatchEvent(new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))
    expect(queryMenu()).toBeInTheDocument()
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

  it('closes from a button rendered with asChild, such as Sign out, and returns focus', async () => {
    const user = userEvent.setup()
    const signOut = vi.fn()
    render(
      <MobileNav defaultOpen>
        <MobileNavTrigger />
        <MobileNavContent>
          <MobileNavItem asChild>
            <button type="button" onClick={signOut}>
              Sign out
            </button>
          </MobileNavItem>
        </MobileNavContent>
      </MobileNav>,
    )
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalledOnce()
    expect(queryMenu()).not.toBeInTheDocument()
    await waitFor(() => expect(getTrigger()).toHaveFocus())
  })

  it('closes from a button even with a modifier key held, which means nothing to it', () => {
    const signOut = vi.fn()
    render(
      <MobileNav defaultOpen>
        <MobileNavContent>
          <MobileNavItem asChild>
            <button type="button" onClick={signOut}>
              Sign out
            </button>
          </MobileNavItem>
        </MobileNavContent>
      </MobileNav>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }), { shiftKey: true })
    expect(signOut).toHaveBeenCalledOnce()
    expect(queryMenu()).not.toBeInTheDocument()
  })
})

describe('MobileNavClose', () => {
  it('ends a long name in an ellipsis, which a flex container never draws for its own text', () => {
    render(<MobileNavClose>Acme</MobileNavClose>)
    expect(screen.getByRole('button', { name: 'Acme' })).toHaveClass(
      'inline-block',
      'truncate',
      // Beside an icon the name is an element, and the consumer's to truncate.
      'has-[>*]:inline-flex',
    )
  })

  it('is a button that closes the menu and returns focus, for anything but a link', async () => {
    const user = userEvent.setup()
    const ref = React.createRef<HTMLElement>()
    const onClick = vi.fn()
    render(
      <MobileNav defaultOpen>
        <MobileNavTrigger />
        <MobileNavContent
          actions={
            <MobileNavClose ref={ref} className="custom" onClick={onClick}>
              Cancel
            </MobileNavClose>
          }
        />
      </MobileNav>,
    )
    const button = screen.getByRole('button', { name: 'Cancel' })
    expect(ref.current).toBe(button)
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveClass('custom', 'min-h-11', 'min-w-11')
    await user.click(button)
    expect(onClick).toHaveBeenCalledOnce()
    expect(queryMenu()).not.toBeInTheDocument()
    await waitFor(() => expect(getTrigger()).toHaveFocus())
  })

  it('closes from a brand link whose handler prevents the default, like next/link', async () => {
    const user = userEvent.setup()
    const navigate = vi.fn()
    render(
      <MobileNav defaultOpen>
        <MobileNavTrigger />
        <MobileNavContent
          title={
            <MobileNavClose asChild>
              <a
                href="/"
                onClick={(event) => {
                  event.preventDefault()
                  navigate('/')
                }}
              >
                Acme
              </a>
            </MobileNavClose>
          }
        />
      </MobileNav>,
    )
    expect(screen.getByRole('dialog', { name: 'Acme' })).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Acme' })
    expect(link).not.toHaveAttribute('type')
    fireEvent.click(link, { ctrlKey: true })
    expect(queryMenu()).toBeInTheDocument()
    navigate.mockClear()
    await user.click(link)
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/')
    expect(queryMenu()).not.toBeInTheDocument()
    await act(settle)
    expect(getTrigger()).not.toHaveFocus()
  })

  it('closes from a button even with a modifier key held', () => {
    render(
      <MobileNav defaultOpen>
        <MobileNavContent actions={<MobileNavClose>Cancel</MobileNavClose>} />
      </MobileNav>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }), { shiftKey: true })
    expect(queryMenu()).not.toBeInTheDocument()
  })
})

/*
 * The browser's Tab start is the last focused element, so these record what was focused;
 * tests/e2e/mobile-nav.spec.ts presses the key.
 */
describe('focus after a chosen item', () => {
  const PAGE = window.location.href.split('#')[0]!

  interface HappyWindow {
    readonly happyDOM: { readonly settings: { readonly navigation: object } }
  }

  interface PageProps {
    /** The item's own attributes. */
    readonly link?: React.ComponentPropsWithoutRef<typeof MobileNavItem>
    /** The app handles the click itself, as a router's Link does, instead of the browser. */
    readonly isRouted?: boolean
    readonly onChoose?: () => void
    readonly children?: React.ReactNode
  }

  function Page({ link, isRouted = false, onChoose, children }: PageProps): React.JSX.Element {
    return (
      <>
        <MobileNav defaultOpen>
          <MobileNavTrigger />
          <MobileNavContent>
            <MobileNavItem
              {...link}
              onClick={(event) => {
                if (isRouted) event.preventDefault()
                onChoose?.()
              }}
            >
              Go
            </MobileNavItem>
          </MobileNavContent>
        </MobileNav>
        {children}
      </>
    )
  }

  /** The elements that took focus since the call, in order. */
  function recordFocus(): Element[] {
    const focused: Element[] = []
    const focus = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, o) {
      // Happy DOM focuses any element; a browser only one with a tab index.
      if (this.tabIndex < 0 && !this.hasAttribute('tabindex')) return
      focus.call(this, o)
      if (document.activeElement === this) focused.push(this)
    })
    return focused
  }

  const choose = async (): Promise<void> => {
    fireEvent.click(screen.getByText('Go'))
    await act(settle)
  }

  beforeAll(() => {
    // Happy DOM would fetch the page a followed link leads to, and take its URL.
    const { settings } = (window as unknown as HappyWindow).happyDOM
    Object.assign(settings.navigation, {
      disableMainFrameNavigation: true,
      disableChildPageNavigation: true,
      disableFallbackToSetURL: true,
    })
  })

  it('keeps the focus the app moved', async () => {
    const heading = React.createRef<HTMLHeadingElement>()
    render(
      <Page
        link={{ href: '/writing' }}
        isRouted
        onChoose={() => queueMicrotask(() => heading.current?.focus())}
      >
        <h1 ref={heading} tabIndex={-1}>
          Writing
        </h1>
      </Page>,
    )
    await choose()
    expect(screen.getByRole('heading', { name: 'Writing' })).toHaveFocus()
  })

  it.each([
    [
      'a routed link',
      <a href="/writing" key="link">
        Go
      </a>,
    ],
    [
      'a button that opens a search field',
      <button type="button" key="button">
        Go
      </button>,
    ],
  ])('gives back the focus the app moved while the menu still held it: %s', async (_, item) => {
    const field = React.createRef<HTMLInputElement>()
    render(
      <>
        <MobileNav defaultOpen>
          <MobileNavTrigger />
          <MobileNavContent>
            <MobileNavItem
              asChild
              onClick={(event) => {
                event.preventDefault()
                field.current?.focus()
              }}
            >
              {item}
            </MobileNavItem>
          </MobileNavContent>
        </MobileNav>
        <input ref={field} aria-label="Search" />
      </>,
    )
    await choose()
    expect(screen.getByLabelText('Search')).toHaveFocus()
  })

  it('ignores a focus the open menu refused before the link was chosen', async () => {
    render(
      <Page link={{ href: '/writing' }} isRouted>
        <input aria-label="Search" />
      </Page>,
    )
    screen.getByLabelText('Search').focus()
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    await choose()
    expect(screen.getByLabelText('Search')).not.toHaveFocus()
  })

  const LEAVES_READER_HERE: readonly (readonly [string, PageProps['link']])[] = [
    ['a new tab', { href: '/writing', target: '_blank' }],
    ['a new tab at an in-page target', { href: '#writing', target: '_blank' }],
    ['a named window', { href: '/writing', target: 'help' }],
    ['a mail link', { href: 'mailto:hello@example.com' }],
    ['a phone link', { href: 'tel:+15550100' }],
    ['a download', { href: '/cv.pdf', download: 'cv.pdf' }],
    ['no href', {}],
  ]

  it.each([
    ...LEAVES_READER_HERE,
    ['a #hash with no target', { href: '#missing' }],
    ['a malformed #hash', { href: '#%E0%A4%A' }],
  ] as const)('returns to the trigger for %s, which the browser handles', async (_, link) => {
    render(
      <Page link={link}>
        <section id="writing" />
      </Page>,
    )
    await choose()
    expect(getTrigger()).toHaveFocus()
  })

  it.each(LEAVES_READER_HERE)(
    'returns to the trigger for %s, which the app handles',
    async (_, link) => {
      render(
        <Page link={link} isRouted>
          <section id="writing" />
        </Page>,
      )
      await choose()
      expect(getTrigger()).toHaveFocus()
    },
  )

  // Focusing the target here too would run the page's focus handlers for nothing.
  it.each(['#writing', '#', '#top', '#Top'])(
    'leaves the Tab start of %s to the browser that follows it',
    async (href) => {
      render(
        <Page link={{ href }}>
          <section id="writing" />
        </Page>,
      )
      const focused = recordFocus()
      vi.spyOn(document.body, 'matches').mockReturnValue(false)
      await choose()
      expect(focused).toEqual([])
    },
  )

  it.each([
    [`${PAGE}#writing`, { id: 'writing' }],
    ['#writing', { id: 'writing' }],
    ['#caf%C3%A9', { id: 'café' }],
    ['#café', { id: 'café' }],
    // An id that is itself percent-encoded wins, as in the browser.
    ['#caf%C3%A9', { id: 'caf%C3%A9' }],
    ['#100%', { id: '100%' }],
    ['#a#b', { id: 'a#b' }],
    ['#top', { id: 'top' }],
  ])('starts Tab at the target of %s and leaves no trace', async (href, target) => {
    render(
      <Page link={{ href }} isRouted>
        <section {...target} data-testid="target" />
      </Page>,
    )
    const focused = recordFocus()
    await choose()
    const section = screen.getByTestId('target')
    expect(focused.at(-1)).toBe(section)
    expect(section).not.toHaveAttribute('tabindex')
    expect(document.body).toHaveFocus()
  })

  it('finds a target by the name of an anchor, but of nothing else', async () => {
    render(
      <Page link={{ href: '#writing' }} isRouted>
        <input name="writing" />
        <span
          ref={(host) => {
            // React's types no longer have the attribute.
            if (host) host.innerHTML = '<a name="writing" data-testid="target"></a>'
          }}
        />
      </Page>,
    )
    const focused = recordFocus()
    await choose()
    expect(focused.at(-1)).toBe(screen.getByTestId('target'))
  })

  it('focuses a target that takes focus', async () => {
    render(
      <Page link={{ href: '#writing' }} isRouted>
        <h2 id="writing" tabIndex={-1}>
          Writing
        </h2>
      </Page>,
    )
    await choose()
    const target = screen.getByRole('heading', { name: 'Writing' })
    expect(target).toHaveFocus()
    expect(target).toHaveAttribute('tabindex', '-1')
  })

  it("keeps the target's own tabindex when it takes no focus", async () => {
    render(
      <Page link={{ href: '#writing' }} isRouted>
        <section id="writing" tabIndex={-1} />
      </Page>,
    )
    const target = document.getElementById('writing')!
    // Such as a hidden target.
    vi.spyOn(target, 'matches').mockReturnValue(false)
    await choose()
    expect(target).toHaveAttribute('tabindex', '-1')
  })

  it.each([
    ['another page', '/writing#writing'],
    ['a missing target, such as the page of a hash router', '#/missing'],
    ['a malformed #hash', '#%E0%A4%A'],
    ['#', '#'],
    ['#top', '#top'],
  ])('starts Tab at the top of the page for %s', async (_, href) => {
    render(
      <Page link={{ href }} isRouted>
        <section id="writing" />
      </Page>,
    )
    // Happy DOM calls the body focused whenever nothing is. A browser does not.
    vi.spyOn(document.body, 'matches').mockReturnValue(false)
    const focused = recordFocus()
    await choose()
    expect(focused.at(-1)).toBe(document.body)
    expect(document.body).not.toHaveAttribute('tabindex')
  })

  it('forgets the choice when the parent opens the menu again', async () => {
    const item = (
      <MobileNavItem href="/writing" onClick={(event) => event.preventDefault()}>
        Go
      </MobileNavItem>
    )
    const nav = (open: boolean): React.JSX.Element => (
      <MobileNav open={open}>
        <MobileNavTrigger />
        <MobileNavContent>{item}</MobileNavContent>
      </MobileNav>
    )
    const { rerender } = render(nav(true))
    fireEvent.click(screen.getByText('Go'))
    rerender(nav(false))
    await act(settle)
    expect(getTrigger()).not.toHaveFocus()
    rerender(nav(true))
    rerender(nav(false))
    await act(settle)
    expect(getTrigger()).toHaveFocus()
  })
})
