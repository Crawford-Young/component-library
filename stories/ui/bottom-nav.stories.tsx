import type { Meta, StoryObj } from '@storybook/react'
import { Calendar, CheckSquare, Menu, RefreshCw, Target } from 'lucide-react'
import { BottomNav, BottomNavItem } from '@/components/ui/bottom-nav'

const meta: Meta<typeof BottomNav> = {
  title: 'Layout/BottomNav',
  component: BottomNav,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Phone tab bar (#245): fixed to the bottom edge below `md`, 64px tall plus `env(safe-area-inset-bottom)`, hidden at `md` and up. Up to 5 `BottomNavItem`s, icon over label, each at least 44px and filling its share of the bar; the current one gets `aria-current="page"` and the accent icon pill. `asChild` renders a framework Link or a `<button>` instead of the anchor. Pass it to `AppShell`\'s `bottomNav` slot, which hides the sidebar rail and pads the content below `md`. View at a phone width: at `md` and up the bar is not shown.',
      },
    },
  },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
}
export default meta
type Story = StoryObj<typeof BottomNav>

const items = [
  { label: 'Calendar', href: '#calendar', icon: <Calendar /> },
  { label: 'Goals', href: '#goals', icon: <Target /> },
  { label: 'Habits', href: '#habits', icon: <RefreshCw /> },
  { label: 'Tasks', href: '#tasks', icon: <CheckSquare /> },
]

export const Default: Story = {
  render: () => (
    <div className="min-h-screen bg-background p-4 text-sm text-foreground">
      Page content
      <BottomNav>
        {items.map((item, i) => (
          <BottomNavItem
            key={item.href}
            href={item.href}
            icon={item.icon}
            label={item.label}
            isActive={i === 0}
          />
        ))}
        {/* A non-route action: asChild renders the consumer's button. */}
        <BottomNavItem asChild icon={<Menu />} label="More">
          <button type="button" />
        </BottomNavItem>
      </BottomNav>
    </div>
  ),
}
