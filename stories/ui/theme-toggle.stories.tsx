import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { ThemeToggle, type ThemeToggleTheme } from '@/components/ui/theme-toggle'

const meta: Meta<typeof ThemeToggle> = {
  title: 'Inputs/ThemeToggle',
  component: ThemeToggle,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
}

export default meta
type Story = StoryObj<typeof ThemeToggle>

function Controlled(): React.JSX.Element {
  const [theme, setTheme] = React.useState<ThemeToggleTheme>('dark')
  return <ThemeToggle theme={theme} onThemeChange={setTheme} />
}

/** With next-themes: `<ThemeToggle theme={resolvedTheme} onThemeChange={setTheme} />`. */
export const Default: Story = { render: () => <Controlled /> }

/** Every state side by side: the theme not known yet (server render), light and dark. */
export const States: Story = {
  render: () => (
    <div className="flex gap-2">
      {[undefined, 'light', 'dark'].map((theme) => (
        <ThemeToggle
          key={theme ?? 'unknown'}
          theme={theme}
          onThemeChange={() => undefined}
          aria-label={`Toggle theme, ${theme ?? 'unknown'}`}
        />
      ))}
    </div>
  ),
}
