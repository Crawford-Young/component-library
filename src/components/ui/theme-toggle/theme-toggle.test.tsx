import * as React from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from './theme-toggle'

expect.extend(toHaveNoViolations)

const button = (): HTMLElement => screen.getByRole('button')

describe('ThemeToggle', () => {
  it.each([
    ['light', 'lucide-sun'],
    ['dark', 'lucide-moon'],
  ])('shows the current theme (%s) as a 16px icon', (theme, icon) => {
    render(<ThemeToggle theme={theme} onThemeChange={vi.fn()} />)
    const svg = button().querySelector('svg')
    expect(svg).toHaveClass(icon, 'size-4')
    expect(button().querySelectorAll('svg')).toHaveLength(1)
  })

  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
    // A `system` value or an unset theme is not a dead button: it asks for dark.
    ['system', 'dark'],
    [undefined, 'dark'],
  ])('from %s a press asks for %s', async (theme, next) => {
    const user = userEvent.setup()
    const onThemeChange = vi.fn()
    render(<ThemeToggle theme={theme} onThemeChange={onThemeChange} />)
    await user.click(button())
    expect(onThemeChange).toHaveBeenCalledExactlyOnceWith(next)
  })

  it('keeps one accessible name and the same icon box whether or not the theme is known', () => {
    const { rerender } = render(<ThemeToggle theme={undefined} onThemeChange={vi.fn()} />)
    expect(button()).toHaveAccessibleName('Toggle theme')
    expect(button().querySelector('svg')).toBeNull()
    expect(button().querySelector('span.size-4')).toBeInTheDocument()
    for (const theme of ['light', 'dark']) {
      rerender(<ThemeToggle theme={theme} onThemeChange={vi.fn()} />)
      expect(button()).toHaveAccessibleName('Toggle theme')
      expect(button().querySelector('span.size-4 > svg')).toBeInTheDocument()
    }
  })

  it('is a 40px icon button that grows to 44px on coarse pointers', () => {
    render(<ThemeToggle theme="dark" onThemeChange={vi.fn()} />)
    expect(button()).toHaveClass(
      'h-10',
      'w-10',
      '[@media(pointer:coarse)]:min-h-11',
      '[@media(pointer:coarse)]:min-w-11',
    )
  })

  it.each([
    ['light', 'Switch to dark theme'],
    ['dark', 'Switch to light theme'],
    [undefined, 'Toggle theme'],
  ])('from %s its tooltip reads "%s", with no provider from the consumer', async (theme, text) => {
    const user = userEvent.setup()
    render(<ThemeToggle theme={theme} onThemeChange={vi.fn()} />)
    await user.tab()
    expect(button()).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text)
  })

  it.each([
    [undefined, 'top'],
    ['right', 'right'],
  ] as const)('with tooltipSide %s its tooltip opens on the %s', async (tooltipSide, side) => {
    const user = userEvent.setup()
    render(<ThemeToggle theme="dark" onThemeChange={vi.fn()} tooltipSide={tooltipSide} />)
    await user.hover(button())
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip.closest('[data-side]')).toHaveAttribute('data-side', side)
  })

  it('takes a translated name and tooltip', async () => {
    const user = userEvent.setup()
    render(
      <ThemeToggle
        theme="dark"
        onThemeChange={vi.fn()}
        aria-label="Thema wechseln"
        tooltip="Helles Thema"
      />,
    )
    expect(button()).toHaveAccessibleName('Thema wechseln')
    await user.tab()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Helles Thema')
  })

  it('passes native button props through and forwards its ref', async () => {
    const user = userEvent.setup()
    const ref = React.createRef<HTMLButtonElement>()
    const onClick = vi.fn()
    const onThemeChange = vi.fn()
    render(
      <ThemeToggle
        ref={ref}
        theme="dark"
        onThemeChange={onThemeChange}
        onClick={onClick}
        className="ml-2"
        data-testid="tt"
      />,
    )
    expect(ref.current).toBe(button())
    expect(button()).toHaveAttribute('type', 'button')
    expect(button()).toHaveAttribute('data-testid', 'tt')
    expect(button()).toHaveClass('ml-2')
    await user.click(button())
    expect(onClick).toHaveBeenCalledOnce()
    expect(onThemeChange).toHaveBeenCalledOnce()
  })

  it("leaves the theme alone when the consumer's onClick prevents default", async () => {
    const user = userEvent.setup()
    const onThemeChange = vi.fn()
    render(
      <ThemeToggle
        theme="dark"
        onThemeChange={onThemeChange}
        onClick={(event) => event.preventDefault()}
      />,
    )
    await user.click(button())
    expect(onThemeChange).not.toHaveBeenCalled()
  })

  it('has no axe violations', async () => {
    const { container } = render(<ThemeToggle theme="dark" onThemeChange={vi.fn()} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('ThemeToggle SSR', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('renders no icon on the server, so a client-only theme cannot mismatch on hydration', async () => {
    // next-themes returns undefined on the server and the stored theme on the first client render.
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const html = renderToString(<ThemeToggle theme={undefined} onThemeChange={vi.fn()} />)
    expect(html).toContain('aria-label="Toggle theme"')
    expect(html).toContain('size-4')
    expect(html).not.toContain('<svg')

    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const root = await act(async () =>
      hydrateRoot(host, <ThemeToggle theme="dark" onThemeChange={vi.fn()} />),
    )
    expect(errors).not.toHaveBeenCalled()
    expect(host.querySelector('svg')).toHaveClass('lucide-moon')
    act(() => root.unmount())
  })
})
