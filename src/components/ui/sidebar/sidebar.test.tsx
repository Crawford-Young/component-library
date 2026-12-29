import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, beforeEach, vi } from 'vitest'
import { SidebarBrand } from '../sidebar-brand'
import { SidebarItem } from '../sidebar-item'
import { Sidebar } from './sidebar'

const PENDING_WIDTH = 'w-(--cy-sidebar-w)'
const PHONE_WIDTH = '[@media(max-width:767px)]:[--cy-sidebar-w:3.5rem]'
const PHONE_HIDDEN = ['w-0', 'flex-none', 'overflow-hidden', 'pr-0', 'opacity-0'].map(
  (utility) => `[@media(max-width:767px)]:${utility}`,
)

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia')

afterEach(() => {
  vi.restoreAllMocks()
  if (matchMediaDescriptor) Object.defineProperty(window, 'matchMedia', matchMediaDescriptor)
  else Reflect.deleteProperty(window, 'matchMedia')
})

/** jsdom ships no `window.matchMedia`; happy-dom may define it on the prototype. */
function removeMatchMedia(): void {
  Reflect.deleteProperty(window, 'matchMedia')
  if ('matchMedia' in window) {
    Object.defineProperty(window, 'matchMedia', {
      value: undefined,
      configurable: true,
      writable: true,
    })
  }
}

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value
    },
    removeItem: (key: string) => {
      delete store[key]
    },
    clear: () => {
      store = {}
    },
  }
})()

beforeEach(() => {
  localStorageMock.clear()
  Object.defineProperty(window, 'localStorage', { value: localStorageMock, writable: true })
})

const cleanups: Array<() => void> = []
afterEach(() => {
  cleanups.splice(0).forEach((fn) => fn())
})

describe('Sidebar', () => {
  it('renders children', () => {
    render(
      <Sidebar>
        <div>nav item</div>
      </Sidebar>,
    )
    expect(screen.getByText('nav item')).toBeInTheDocument()
  })

  it('renders header slot when provided', () => {
    render(
      <Sidebar header={<span>Logo</span>}>
        <div />
      </Sidebar>,
    )
    expect(screen.getByText('Logo')).toBeInTheDocument()
  })

  it('renders footer slot when provided', () => {
    render(
      <Sidebar footer={<span>User</span>}>
        <div />
      </Sidebar>,
    )
    expect(screen.getByText('User')).toBeInTheDocument()
  })

  it('renders collapse toggle button', () => {
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument()
  })

  it('starts expanded by default', () => {
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    const aside = screen.getByRole('complementary')
    expect(aside).toHaveClass('w-64')
  })

  it('collapses when toggle is clicked', async () => {
    const user = userEvent.setup()
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    const aside = screen.getByRole('complementary')
    expect(aside).toHaveClass('w-14')
  })

  it('expands when toggle clicked again', async () => {
    const user = userEvent.setup()
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    const aside = screen.getByRole('complementary')
    expect(aside).toHaveClass('w-64')
  })

  it('persists collapsed state to localStorage', async () => {
    const user = userEvent.setup()
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(localStorageMock.getItem('sidebar-collapsed')).toBe('true')
  })

  it('reads initial state from localStorage', () => {
    localStorageMock.setItem('sidebar-collapsed', 'true')
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    const aside = screen.getByRole('complementary')
    expect(aside).toHaveClass('w-14')
  })

  it('shows collapsedHeader when collapsed', async () => {
    const user = userEvent.setup()
    render(
      <Sidebar header={<span>Full Header</span>} collapsedHeader={<span>Logo Only</span>}>
        <div />
      </Sidebar>,
    )
    expect(screen.getByText('Full Header')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(screen.queryByText('Full Header')).not.toBeInTheDocument()
    expect(screen.getByText('Logo Only')).toBeInTheDocument()
  })

  it('restores header when expanded', async () => {
    const user = userEvent.setup()
    render(
      <Sidebar header={<span>Full Header</span>} collapsedHeader={<span>Logo Only</span>}>
        <div />
      </Sidebar>,
    )
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    expect(screen.getByText('Full Header')).toBeInTheDocument()
    expect(screen.queryByText('Logo Only')).not.toBeInTheDocument()
  })

  it('defaults to expanded when localStorage access throws (SSR / privacy mode)', () => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new ReferenceError('localStorage is not defined')
    })
    render(
      <Sidebar>
        <div />
      </Sidebar>,
    )
    const aside = screen.getByRole('complementary')
    expect(aside).toHaveClass('w-64')
  })

  it('shows header when collapsed with no collapsedHeader provided', async () => {
    const user = userEvent.setup()
    render(
      <Sidebar header={<span>Always Header</span>}>
        <div />
      </Sidebar>,
    )
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    expect(screen.getByText('Always Header')).toBeInTheDocument()
  })

  it('controlled: renders collapsed from the prop and ignores localStorage', () => {
    localStorage.setItem('sidebar-collapsed', 'false')
    render(<Sidebar collapsed>{<span>nav</span>}</Sidebar>)
    expect(screen.getByLabelText('Main sidebar')).toHaveClass('w-14')
  })

  it('controlled: toggle fires onCollapsedChange without writing localStorage', async () => {
    localStorage.removeItem('sidebar-collapsed')
    const handler = vi.fn()
    render(
      <Sidebar collapsed={false} onCollapsedChange={handler}>
        <span>nav</span>
      </Sidebar>,
    )
    await userEvent.click(screen.getByLabelText('Collapse sidebar'))
    expect(handler).toHaveBeenCalledWith(true)
    expect(localStorage.getItem('sidebar-collapsed')).toBeNull()
  })

  describe('at phone width (below the md breakpoint)', () => {
    function mockViewport(maxWidthMatches: boolean): ReturnType<typeof vi.spyOn> {
      return vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) =>
          ({
            matches: query === '(max-width: 767px)' && maxWidthMatches,
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
          }) as unknown as MediaQueryList,
      )
    }

    it('uncontrolled: starts collapsed', () => {
      mockViewport(true)
      render(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-14')
      expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument()
    })

    it('uncontrolled: starts collapsed even when a wider screen stored "expanded"', () => {
      localStorageMock.setItem('sidebar-collapsed', 'false')
      mockViewport(true)
      render(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-14')
    })

    it('uncontrolled: the narrow default is neither persisted nor reported as a toggle', () => {
      mockViewport(true)
      const handler = vi.fn()
      render(<Sidebar onCollapsedChange={handler}>{<span>nav</span>}</Sidebar>)
      expect(localStorageMock.getItem('sidebar-collapsed')).toBeNull()
      expect(handler).not.toHaveBeenCalled()
    })

    it('uncontrolled: can still be expanded by the toggle', async () => {
      mockViewport(true)
      render(<Sidebar>{<span>nav</span>}</Sidebar>)
      await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
      expect(screen.getByRole('complementary')).toHaveClass('w-64')
    })

    it('controlled: the prop still wins', () => {
      mockViewport(true)
      render(<Sidebar collapsed={false}>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-64')
    })

    it('uncontrolled: starts expanded above the breakpoint', () => {
      mockViewport(false)
      render(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-64')
    })

    it('uncontrolled: a re-render after shrinking to phone width keeps the mount-time state', () => {
      mockViewport(false)
      const { rerender } = render(<Sidebar>{<span>nav</span>}</Sidebar>)
      mockViewport(true)
      rerender(<Sidebar className="x">{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-64')
    })

    it('uncontrolled: a re-render after growing past the breakpoint stays collapsed', () => {
      mockViewport(true)
      const { rerender } = render(<Sidebar>{<span>nav</span>}</Sidebar>)
      mockViewport(false)
      rerender(<Sidebar className="x">{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-14')
    })

    // SSR and the hydration pass must render identically, so the viewport is never read during
    // render on the server or during hydration — only in the first client render after it.
    it('server render ignores the viewport and does not read matchMedia', () => {
      const spy = mockViewport(true)
      const html = renderToString(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(html).toContain('[--cy-sidebar-w:16rem]')
      expect(html).toContain('Collapse sidebar')
      expect(spy).not.toHaveBeenCalled()
    })

    function serverAside(ui: React.JSX.Element): HTMLElement {
      const host = document.createElement('div')
      host.innerHTML = renderToString(ui)
      return within(host).getByRole('complementary')
    }

    it('server render is already the collapsed width on a phone, by CSS', () => {
      expect(serverAside(<Sidebar>{<span>nav</span>}</Sidebar>)).toHaveClass(
        PENDING_WIDTH,
        '[--cy-sidebar-w:16rem]',
        PHONE_WIDTH,
      )
    })

    it.each(['w-64', 'w-80', 'w-full', 'w-64 md:w-80'])(
      'a %s from the consumer replaces the server width',
      (width) => {
        const aside = serverAside(<Sidebar className={width}>{<span>nav</span>}</Sidebar>)
        expect(aside).toHaveClass(...width.split(' '))
        expect(aside).not.toHaveClass(PENDING_WIDTH)
      },
    )

    // A width utility behind the library's own media query would beat these in stylesheet order.
    it.each(['w-64', 'sm:w-80', 'max-md:w-full'])(
      'no media-query width competes with a %s from the consumer',
      (width) => {
        const aside = serverAside(<Sidebar className={width}>{<span>nav</span>}</Sidebar>)
        expect(aside).toHaveClass(width)
        const variantWidths = [...aside.classList].filter((name) => /:w-/.test(name))
        expect(variantWidths.filter((name) => name !== width)).toEqual([])
      },
    )

    it('server render hides item and brand labels on phones, by CSS, until mounted', () => {
      const ui = (
        <Sidebar header={<SidebarBrand logo="L" title="Brand" />}>
          <SidebarItem icon="I" label="Home" href="/" />
        </Sidebar>
      )
      const host = document.createElement('div')
      host.innerHTML = renderToString(ui)
      const label = (root: HTMLElement, text: string): HTMLElement => within(root).getByText(text)
      expect(label(host, 'Home')).toHaveClass(...PHONE_HIDDEN)
      expect(label(host, 'Brand')).toHaveClass(...PHONE_HIDDEN)
      mockViewport(false)
      const { container } = render(ui)
      expect(label(container, 'Home')).not.toHaveClass(PHONE_HIDDEN[0])
      expect(label(container, 'Brand')).not.toHaveClass(PHONE_HIDDEN[0])
    })

    it('uncontrolled: the CSS phone width is gone once mounted, so the toggle can expand it', async () => {
      mockViewport(true)
      render(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).not.toHaveClass(PENDING_WIDTH)
      await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
      expect(screen.getByRole('complementary')).toHaveClass('w-64')
    })

    it('controlled: the server renders the prop width at every viewport', () => {
      const html = renderToString(<Sidebar collapsed={false}>{<span>nav</span>}</Sidebar>)
      expect(html).toContain('w-64')
      expect(html).not.toContain(PENDING_WIDTH)
    })

    it('uncontrolled: animates the width only once the user has toggled it', async () => {
      mockViewport(true)
      render(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).not.toHaveClass('transition-all')
      await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }))
      expect(screen.getByRole('complementary')).toHaveClass(
        'transition-all',
        'motion-reduce:transition-none',
      )
    })

    it('controlled: a width change from outside animates', () => {
      const { rerender } = render(<Sidebar collapsed={false}>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-64', 'transition-all')
      rerender(<Sidebar collapsed>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-14', 'transition-all')
    })

    it('starts expanded without throwing where window.matchMedia does not exist (jsdom)', () => {
      removeMatchMedia()
      expect(typeof window.matchMedia).not.toBe('function')
      render(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(screen.getByRole('complementary')).toHaveClass('w-64')
    })
  })

  describe('hydration with a stored preference', () => {
    it('first client render matches the server, then the stored preference applies', async () => {
      // server render: nothing stored is visible
      const html = renderToString(<Sidebar>{<span>nav</span>}</Sidebar>)
      expect(html).toContain('[--cy-sidebar-w:16rem]')
      localStorageMock.setItem('sidebar-collapsed', 'true')
      const container = document.createElement('div')
      container.innerHTML = html
      document.body.appendChild(container)
      cleanups.push(() => container.remove())
      const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const recoverable = vi.fn()
      let root!: ReturnType<typeof hydrateRoot>
      await act(async () => {
        root = hydrateRoot(container, <Sidebar>{<span>nav</span>}</Sidebar>, {
          onRecoverableError: recoverable,
        })
      })
      expect(recoverable).not.toHaveBeenCalled()
      expect(errors).not.toHaveBeenCalled()
      expect(container.querySelector('aside')).toHaveClass('w-14')
      expect(container.querySelector('aside')).not.toHaveClass('transition-all')
      await act(async () => root.unmount())
    })
  })

  it('controlled: a stored collapsed preference never overrides collapsed={false}', () => {
    localStorage.setItem('sidebar-collapsed', 'true')
    render(<Sidebar collapsed={false}>{<span>nav</span>}</Sidebar>)
    expect(screen.getByLabelText('Main sidebar')).toHaveClass('w-64')
  })

  it('uncontrolled: a throwing localStorage write still toggles and fires onCollapsedChange', async () => {
    localStorage.removeItem('sidebar-collapsed')
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const handler = vi.fn()
    render(<Sidebar onCollapsedChange={handler}>{<span>nav</span>}</Sidebar>)
    await userEvent.click(screen.getByLabelText('Collapse sidebar'))
    expect(handler).toHaveBeenCalledWith(true)
    expect(screen.getByLabelText('Main sidebar')).toHaveClass('w-14')
    setItem.mockRestore()
  })

  it('uncontrolled: toggle still persists to localStorage and fires onCollapsedChange', async () => {
    localStorage.removeItem('sidebar-collapsed')
    const handler = vi.fn()
    render(<Sidebar onCollapsedChange={handler}>{<span>nav</span>}</Sidebar>)
    await userEvent.click(screen.getByLabelText('Collapse sidebar'))
    expect(handler).toHaveBeenCalledWith(true)
    expect(localStorage.getItem('sidebar-collapsed')).toBe('true')
  })
})

describe('Sidebar collapse button colour change', () => {
  it('runs no colour transition', () => {
    render(<Sidebar>items</Sidebar>)
    expect(screen.getByRole('button', { name: /sidebar/i }).className).not.toMatch(/\btransition/)
  })
})
