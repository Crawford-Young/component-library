import { render, screen } from '@testing-library/react'
import type { Rule } from 'postcss'
import { describe, expect, it } from 'vitest'
import { compileTailwind } from '../../../../tests/unit/compile-tailwind'
import { FormControl, FormDescription, FormField, FormLabel, FormMessage } from './form-field'

describe('FormField', () => {
  it('renders children', () => {
    render(
      <FormField>
        <span>child</span>
      </FormField>,
    )
    expect(screen.getByText('child')).toBeInTheDocument()
  })

  it('puts the 0.5rem between parts above each later part, so an inline label keeps it (#312)', async () => {
    const { container } = render(<FormField>x</FormField>)
    // Tailwind 4's space-y-* is a bottom margin on every part but the last: the inline
    // FormLabel drops it, so the label would touch its control.
    const root = await compileTailwind(
      `@import 'tailwindcss/theme.css';
       @import 'tailwindcss/utilities.css' source(none);
       @config './fixtures/consumer.tailwind.config.ts';
       @source inline(${JSON.stringify((container.firstChild as HTMLElement).className)});`,
    )
    const margins: string[] = []
    root.walkDecls(/^margin/, (decl) => {
      const rule = decl.parent as Rule
      margins.push(`${rule.selector.replace(/^\S+/, '&')} { ${decl.prop}: ${decl.value} }`)
    })
    expect(margins).toEqual([
      '& > :not([hidden]) ~ :not([hidden]) { margin-top: calc(var(--spacing) * 2) }',
    ])
  })

  it('generates an id and threads it to FormLabel htmlFor and FormControl id', () => {
    render(
      <FormField>
        <FormLabel>My label</FormLabel>
        <FormControl>
          <input />
        </FormControl>
      </FormField>,
    )
    const label = screen.getByText('My label')
    const input = screen.getByRole('textbox')
    expect(label).toHaveAttribute('for', input.id)
    expect(input.id).toBeTruthy()
  })

  it('FormLabel renders with correct styling', () => {
    render(
      <FormField>
        <FormLabel>Label text</FormLabel>
      </FormField>,
    )
    const label = screen.getByText('Label text')
    expect(label.tagName).toBe('LABEL')
  })

  it('FormDescription renders with correct styling', () => {
    render(<FormDescription>hint text</FormDescription>)
    const el = screen.getByText('hint text')
    expect(el.tagName).toBe('P')
    expect(el.className).toContain('text-sm')
    expect(el.className).toContain('text-muted-foreground')
  })

  it('FormMessage renders with destructive-text styling', () => {
    render(<FormMessage>error text</FormMessage>)
    const el = screen.getByText('error text')
    const tokens = el.className.split(/\s+/)
    expect(el.tagName).toBe('P')
    expect(tokens).toContain('text-sm')
    expect(tokens).toContain('text-destructive-text')
    expect(tokens).not.toContain('text-destructive')
    expect(tokens).toContain('font-medium')
  })

  it('FormDescription renders null when no children', () => {
    const { container } = render(<FormDescription />)
    expect(container.firstChild).toBeNull()
  })

  it('FormMessage renders null when no children', () => {
    const { container } = render(<FormMessage />)
    expect(container.firstChild).toBeNull()
  })

  it('FormControl forwards ref', () => {
    const ref = { current: null as HTMLInputElement | null }
    render(
      <FormField>
        <FormControl>
          <input ref={ref} />
        </FormControl>
      </FormField>,
    )
    expect(ref.current).toBeInstanceOf(HTMLInputElement)
  })

  it('useFormField throws when used outside FormField', () => {
    // Render FormLabel outside FormField — it calls useFormField which throws
    expect(() => {
      render(<FormLabel>Label</FormLabel>)
    }).toThrow('useFormField must be used within <FormField>')
  })
})
