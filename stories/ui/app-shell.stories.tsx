import type { Meta, StoryObj } from '@storybook/react'
import { Calendar, CheckSquare, RefreshCw, Settings, Target } from 'lucide-react'
import { AppShell } from '@/components/ui/app-shell'
import { BottomNav, BottomNavItem } from '@/components/ui/bottom-nav'
import { Sidebar } from '@/components/ui/sidebar'
import { SidebarItem } from '@/components/ui/sidebar-item'
import { TopBar } from '@/components/ui/top-bar'

const meta: Meta<typeof AppShell> = {
  title: 'Layout/AppShell',
  component: AppShell,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
}
export default meta
type Story = StoryObj<typeof AppShell>

export const Default: Story = {
  args: {
    sidebar: (
      <aside className="flex h-full w-64 flex-col border-r border-border bg-surface p-4">
        <p className="text-sm text-muted-foreground">Sidebar</p>
      </aside>
    ),
    topbar: (
      <header className="flex h-14 items-center border-b border-border bg-surface px-4">
        <p className="text-sm font-medium">TopBar</p>
      </header>
    ),
    children: (
      <div className="p-4">
        <p className="text-sm text-muted-foreground">Main content area</p>
      </div>
    ),
  },
}

const navItems = [
  { label: 'Calendar', href: '#calendar', icon: <Calendar className="h-4 w-4" /> },
  { label: 'Goals', href: '#goals', icon: <Target className="h-4 w-4" /> },
  { label: 'Habits', href: '#habits', icon: <RefreshCw className="h-4 w-4" /> },
  { label: 'Tasks', href: '#tasks', icon: <CheckSquare className="h-4 w-4" /> },
  { label: 'Settings', href: '#settings', icon: <Settings className="h-4 w-4" /> },
]
const CURRENT = 1
const CONTENT_ROWS = 30

export const WithBottomNav: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Phone navigation (#245): `bottomNav` takes a `BottomNav`. Below `md` the sidebar rail is hidden, the bar is fixed to the bottom (64px plus the bottom safe-area inset) and the main is padded by the same height, so its last row scrolls clear of the bar. At `md` and up the shell is the same as without `bottomNav`. Same items in both navs; view at a phone width to see the bar.',
      },
    },
  },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  args: {
    sidebar: (
      <Sidebar>
        {navItems.map((item, i) => (
          <SidebarItem
            key={item.href}
            href={item.href}
            icon={item.icon}
            label={item.label}
            isActive={i === CURRENT}
          />
        ))}
      </Sidebar>
    ),
    topbar: <TopBar title="Cybond" />,
    bottomNav: (
      <BottomNav>
        {navItems.map((item, i) => (
          <BottomNavItem
            key={item.href}
            href={item.href}
            icon={item.icon}
            label={item.label}
            isActive={i === CURRENT}
          />
        ))}
      </BottomNav>
    ),
    children: (
      <ul className="divide-y divide-border text-sm text-foreground">
        {Array.from({ length: CONTENT_ROWS }, (_, i) => (
          <li key={i}>
            <a href={`#goal-${i + 1}`} className="block px-4 py-3 hover:bg-muted">
              Goal {i + 1}
            </a>
          </li>
        ))}
      </ul>
    ),
  },
}

export const StaticOverflow: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Overflowing content with nothing focusable in it (#568). The main is a tab stop (`tabIndex={0}`), so a keyboard user can focus it and scroll with the arrow keys; without it axe reports `scrollable-region-focusable`. Focus order: sidebar, topbar, main, the main's own focusable content.",
      },
    },
  },
  args: {
    ...Default.args,
    children: (
      <div className="space-y-3 p-4 text-sm text-foreground">
        {Array.from({ length: CONTENT_ROWS }, (_, i) => (
          <p key={i}>Static paragraph {i + 1}. Nothing here takes focus.</p>
        ))}
      </div>
    ),
  },
}
