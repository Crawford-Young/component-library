import type { Meta, StoryObj } from '@storybook/react'
import {
  MobileNav,
  MobileNavContent,
  MobileNavItem,
  MobileNavTrigger,
} from '@/components/ui/mobile-nav'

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
          "A site header's menu for phones: a 44px menu button that opens a full-screen list of links. Choosing a link, Escape, the close button, Back / Forward or growing past `md` closes it, and focus returns to the button. The links are yours: `MobileNavItem` is an `<a>`, or your framework's Link with `asChild`; `isActive` marks the current page with `aria-current`. At `md` and up neither the button nor the menu is shown, so the header shows its own links there. View at a phone width.",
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
