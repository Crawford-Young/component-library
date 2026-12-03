import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from './command'

describe('Command', () => {
  it('renders without errors', () => {
    const { container } = render(
      <Command>
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </Command>,
    )
    expect(container.firstChild).toBeInTheDocument()
  })

  it('renders CommandInput', () => {
    render(
      <Command>
        <CommandInput placeholder="Search…" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </Command>,
    )
    expect(screen.getByPlaceholderText('Search…')).toBeInTheDocument()
  })

  it('renders items in a group', () => {
    render(
      <Command>
        <CommandList>
          <CommandGroup heading="Fruits">
            <CommandItem>Apple</CommandItem>
            <CommandItem>Banana</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>,
    )
    expect(screen.getByText('Apple')).toBeInTheDocument()
    expect(screen.getByText('Banana')).toBeInTheDocument()
    expect(screen.getByText('Fruits')).toBeInTheDocument()
  })

  it('filters items on type', async () => {
    const user = userEvent.setup()
    render(
      <Command>
        <CommandInput placeholder="Search…" />
        <CommandList>
          <CommandGroup>
            <CommandItem value="apple">Apple</CommandItem>
            <CommandItem value="banana">Banana</CommandItem>
            <CommandItem value="cherry">Cherry</CommandItem>
          </CommandGroup>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </Command>,
    )
    await user.type(screen.getByPlaceholderText('Search…'), 'ban')
    // cmdk v1 removes non-matching items from the DOM
    await waitFor(() => {
      expect(screen.queryByText('Apple')).not.toBeInTheDocument()
      expect(screen.getByText('Banana')).toBeInTheDocument()
    })
  })

  it('shows empty state when no match', async () => {
    const user = userEvent.setup()
    render(
      <Command>
        <CommandInput placeholder="Search…" />
        <CommandList>
          <CommandGroup>
            <CommandItem value="apple">Apple</CommandItem>
          </CommandGroup>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </Command>,
    )
    await user.type(screen.getByPlaceholderText('Search…'), 'xyz')
    await waitFor(() => expect(screen.getByText('No results.')).toBeInTheDocument())
  })

  it('renders CommandSeparator', () => {
    const { container } = render(
      <Command>
        <CommandList>
          <CommandSeparator />
        </CommandList>
      </Command>,
    )
    expect(container.querySelector('[cmdk-separator]')).toBeTruthy()
  })

  it('hides CommandSeparator during search', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <Command>
        <CommandInput placeholder="Search…" />
        <CommandList>
          <CommandGroup>
            <CommandItem value="apple">Apple</CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup>
            <CommandItem value="banana">Banana</CommandItem>
          </CommandGroup>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </Command>,
    )
    await user.type(screen.getByPlaceholderText('Search…'), 'app')
    await waitFor(() => {
      expect(container.querySelector('[cmdk-separator]')).not.toBeInTheDocument()
    })
  })

  it('keeps CommandSeparator visible during search when alwaysRender is true', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <Command>
        <CommandInput placeholder="Search…" />
        <CommandList>
          <CommandGroup>
            <CommandItem value="apple">Apple</CommandItem>
          </CommandGroup>
          <CommandSeparator alwaysRender />
          <CommandGroup>
            <CommandItem value="banana">Banana</CommandItem>
          </CommandGroup>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </Command>,
    )
    await user.type(screen.getByPlaceholderText('Search…'), 'app')
    await waitFor(() => {
      expect(container.querySelector('[cmdk-separator]')).toBeInTheDocument()
    })
  })

  describe('CommandItem state styling', () => {
    // cmdk renders data-disabled / data-selected as "true" OR "false" on every item, so a
    // presence variant (`data-[disabled]:`) styles every item. Map each `data-[…]:` variant on
    // the item to the attribute selector Tailwind generates and check which items it matches.
    function variantSelectors(el: HTMLElement, attr: string): string[] {
      const pattern = new RegExp(`^data-\\[${attr}(?:=([^\\]]+))?\\]:`)
      return el.className
        .split(/\s+/)
        .map((cls) => pattern.exec(cls))
        .filter((m): m is RegExpExecArray => m !== null)
        .map((m) => (m[1] === undefined ? `[data-${attr}]` : `[data-${attr}="${m[1]}"]`))
    }

    function renderItems(): { enabled: HTMLElement; disabled: HTMLElement } {
      render(
        <Command>
          <CommandList>
            <CommandItem value="enabled">Enabled</CommandItem>
            <CommandItem value="disabled" disabled>
              Disabled
            </CommandItem>
          </CommandList>
        </Command>,
      )
      return {
        enabled: screen.getByRole('option', { name: 'Enabled' }),
        disabled: screen.getByRole('option', { name: 'Disabled' }),
      }
    }

    it('applies the disabled styles to a disabled item only', () => {
      const { enabled, disabled } = renderItems()
      const selectors = variantSelectors(enabled, 'disabled')
      expect(selectors.length).toBeGreaterThan(0)
      for (const selector of selectors) {
        expect(enabled.matches(selector)).toBe(false)
        expect(disabled.matches(selector)).toBe(true)
      }
    })

    it('applies the selected styles to the selected item only', () => {
      const { enabled, disabled } = renderItems()
      expect(enabled).toHaveAttribute('aria-selected', 'true')
      const selectors = variantSelectors(enabled, 'selected')
      expect(selectors.length).toBeGreaterThan(0)
      for (const selector of selectors) {
        expect(enabled.matches(selector)).toBe(true)
        expect(disabled.matches(selector)).toBe(false)
      }
    })
  })

  it('renders CommandShortcut', () => {
    render(
      <Command>
        <CommandList>
          <CommandGroup>
            <CommandItem>
              Open
              <CommandShortcut>⌘O</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>,
    )
    expect(screen.getByText('⌘O')).toBeInTheDocument()
  })
})

describe('CommandDialog', () => {
  it('is closed by default', () => {
    render(
      <CommandDialog open={false} onOpenChange={() => {}}>
        <CommandInput placeholder="Search…" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </CommandDialog>,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders dialog when open', () => {
    render(
      <CommandDialog open onOpenChange={() => {}}>
        <CommandInput placeholder="Search…" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </CommandDialog>,
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('renders input inside dialog when open', () => {
    render(
      <CommandDialog open onOpenChange={() => {}}>
        <CommandInput placeholder="Type a command…" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
        </CommandList>
      </CommandDialog>,
    )
    expect(screen.getByPlaceholderText('Type a command…')).toBeInTheDocument()
  })

  it('does not leak sr-only title or description into the DOM when closed', () => {
    render(
      <CommandDialog open={false} onOpenChange={() => {}}>
        <CommandInput placeholder="Search…" />
      </CommandDialog>,
    )
    expect(screen.queryByText('Command palette')).not.toBeInTheDocument()
    expect(screen.queryByText('Type a command or search for an option.')).not.toBeInTheDocument()
  })

  it('nests sr-only title and description inside DialogContent for accessible naming when open', () => {
    render(
      <CommandDialog open onOpenChange={() => {}}>
        <CommandInput placeholder="Search…" />
      </CommandDialog>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Command palette' })
    expect(dialog).toHaveAccessibleDescription('Type a command or search for an option.')
    expect(dialog).toContainElement(screen.getByText('Command palette'))
    expect(dialog).toContainElement(screen.getByText('Type a command or search for an option.'))
  })
})
