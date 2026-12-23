import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  MobileNav,
  MobileNavClose,
  MobileNavContent,
  MobileNavItem,
  MobileNavTrigger,
} from '@/components/ui/mobile-nav'
import { ThemeToggle, type ThemeToggleTheme } from '@/components/ui/theme-toggle'

const PAGES = ['Home', 'Projects', 'Writing', 'Experience', 'About']
/** Enough links to overflow a phone screen. */
const MANY_PAGES = Array.from({ length: 24 }, (_, i) => `Section ${String(i + 1)}`)
const PARAGRAPHS = Array.from({ length: 12 }, (_, i) => i)

const hrefFor = (name: string): string => `#${name.toLowerCase().replace(' ', '-')}`

const meta: Meta<typeof MobileNav> = {
  title: 'Navigation/MobileNav',
  component: MobileNav,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          "A site header's menu for phones: a 44px menu button that opens a full-screen list of links. Choosing an item, Escape, the close button, Back / Forward or growing past `md` closes it. Focus returns to the button, except after a link to another place in this tab: then Tab goes on from there. Focus your app moved itself stays put. The links are yours: `MobileNavItem` is an `<a>`, or your framework's Link with `asChild`; `isActive` marks the current page with `aria-current`. `MobileNavClose` makes a brand link in `title` close the menu too, and `actions` holds controls beside the close button. At `md` and up neither the button nor the menu is shown, so the header shows its own links there. View at a phone width.",
      },
      // An open menu covers its whole page, so each docs preview gets its own.
      story: { inline: false, height: '480px' },
    },
  },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
}
export default meta
type Story = StoryObj<typeof MobileNav>

function SiteDemo({
  pages = PAGES,
  defaultOpen = false,
}: {
  readonly pages?: readonly string[]
  readonly defaultOpen?: boolean
}): React.JSX.Element {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center justify-between border-b border-border px-4">
        <span className="font-semibold">Acme</span>
        <nav aria-label="Main" className="hidden gap-4 md:flex">
          {PAGES.map((name) => (
            <a key={name} href={hrefFor(name)} className="py-2 text-sm font-medium">
              {name}
            </a>
          ))}
        </nav>
        <MobileNav defaultOpen={defaultOpen}>
          <MobileNavTrigger />
          <MobileNavContent title="Acme">
            {pages.map((name, i) => (
              // Your router's link goes inside `asChild`, e.g. next/link.
              <MobileNavItem key={name} asChild isActive={i === 0}>
                <a href={hrefFor(name)}>{name}</a>
              </MobileNavItem>
            ))}
          </MobileNavContent>
        </MobileNav>
      </header>
      <main className="px-4">
        {PAGES.map((name) => (
          <section key={name} id={hrefFor(name).slice(1)} className="space-y-3 py-6">
            <h2 className="text-lg font-semibold">{name}</h2>
            {PARAGRAPHS.map((i) => (
              <p key={i} className="text-sm text-muted-foreground">
                Page content behind the menu does not scroll or take focus while it is open.
              </p>
            ))}
          </section>
        ))}
      </main>
    </div>
  )
}

export const Default: Story = { render: () => <SiteDemo /> }

export const Open: Story = { render: () => <SiteDemo defaultOpen /> }

/** More links than fit: the list scrolls under the top row, and the page behind stays put. */
export const LongList: Story = { render: () => <SiteDemo pages={MANY_PAGES} defaultOpen /> }

const CONTACT_ID = 'contact'

/** As a router's Link does: it prevents the browser's navigation and changes the page itself. */
function RouterDemo({
  defaultOpen = false,
}: {
  readonly defaultOpen?: boolean
}): React.JSX.Element {
  const [page, setPage] = React.useState('Home')
  const [theme, setTheme] = React.useState<ThemeToggleTheme>('dark')
  const headingRef = React.useRef<HTMLHeadingElement>(null)
  const shownPageRef = React.useRef(page)
  React.useEffect(() => {
    if (shownPageRef.current === page) return
    shownPageRef.current = page
    headingRef.current?.focus()
  }, [page])

  const route =
    (name: string) =>
    (event: React.MouseEvent): void => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      history.pushState(null, '', hrefFor(name))
      if (name === 'Contact') document.getElementById(CONTACT_ID)?.scrollIntoView()
      else setPage(name)
    }
  const brand = (
    <a href={hrefFor('Home')} onClick={route('Home')} className="text-lg font-semibold">
      Acme
    </a>
  )

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center justify-between border-b border-border px-4">
        {brand}
        <MobileNav defaultOpen={defaultOpen}>
          <MobileNavTrigger />
          <MobileNavContent
            title={<MobileNavClose asChild>{brand}</MobileNavClose>}
            actions={<ThemeToggle theme={theme} onThemeChange={setTheme} />}
          >
            {[...PAGES, 'Contact'].map((name) => (
              <MobileNavItem key={name} asChild isActive={name === page}>
                <a href={hrefFor(name)} onClick={route(name)}>
                  {name}
                </a>
              </MobileNavItem>
            ))}
          </MobileNavContent>
        </MobileNav>
      </header>
      <main className="space-y-3 px-4 py-6">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold">
          {page}
        </h1>
        {PARAGRAPHS.map((i) => (
          <p key={i} className="text-sm text-muted-foreground">
            The heading takes focus when the page changes. Contact, in this page, does not.
          </p>
        ))}
        <section id={CONTACT_ID} className="min-h-screen space-y-3">
          <h2 className="text-lg font-semibold">Contact</h2>
          <a href="mailto:hello@example.com" className="text-sm underline">
            hello@example.com
          </a>
        </section>
      </main>
    </div>
  )
}

/**
 * A brand link in the top row and a theme toggle beside the close button, with links that a router
 * handles: they prevent the default, and the menu closes all the same.
 */
export const BrandAndActions: Story = { render: () => <RouterDemo /> }

export const BrandAndActionsOpen: Story = { render: () => <RouterDemo defaultOpen /> }

function StayingItemsDemo({
  defaultOpen = false,
}: {
  readonly defaultOpen?: boolean
}): React.JSX.Element {
  const [isSearching, setIsSearching] = React.useState(false)
  const [isSignedIn, setIsSignedIn] = React.useState(true)
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex h-16 items-center justify-between border-b border-border px-4">
        <span className="font-semibold">Acme</span>
        <MobileNav defaultOpen={defaultOpen}>
          <MobileNavTrigger />
          <MobileNavContent title="Acme">
            <MobileNavItem href="?path=/docs" target="_blank" rel="noreferrer">
              Docs (new tab)
            </MobileNavItem>
            <MobileNavItem href="mailto:hello@example.com">Email us</MobileNavItem>
            <MobileNavItem asChild>
              <button type="button" className="w-full" onClick={() => setIsSearching(true)}>
                Search
              </button>
            </MobileNavItem>
            <MobileNavItem asChild>
              <button type="button" className="w-full" onClick={() => setIsSignedIn(!isSignedIn)}>
                {isSignedIn ? 'Sign out' : 'Sign in'}
              </button>
            </MobileNavItem>
          </MobileNavContent>
        </MobileNav>
      </header>
      <main className="space-y-3 px-4 py-6">
        <p className="text-sm">{isSignedIn ? 'Signed in' : 'Signed out'}</p>
        <a href="#help" className="text-sm underline">
          Help
        </a>
      </main>
      <Dialog open={isSearching} onOpenChange={setIsSearching}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Search</DialogTitle>
          <Input aria-label="Search terms" />
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** A new tab, a mail link and buttons: the reader stays on the page, so focus does too. */
export const StayingItems: Story = { render: () => <StayingItemsDemo /> }

export const StayingItemsOpen: Story = { render: () => <StayingItemsDemo defaultOpen /> }
