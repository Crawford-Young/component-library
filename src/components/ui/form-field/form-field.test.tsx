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

describe('FormField errors reach the control', () => {
  const field = (message: string, extra: { described?: string; invalid?: boolean } = {}) => (
    <>
      <p id="own">own note</p>
      <FormField>
        <FormLabel>Email</FormLabel>
        <FormControl>
          <input aria-describedby={extra.described} aria-invalid={extra.invalid} />
        </FormControl>
        <FormDescription>Work address</FormDescription>
        <FormMessage>{message}</FormMessage>
      </FormField>
    </>
  )

  it('describes the control with the description and message, and marks it invalid', () => {
    render(field('Required'))
    const input = screen.getByRole('textbox')
    expect(input).toHaveAccessibleDescription('Work address Required')
    expect(input).toBeInvalid()
  })

  it('drops the message and the invalid mark when the error goes', () => {
    const { rerender } = render(field('Required'))
    rerender(field(''))
    const input = screen.getByRole('textbox')
    expect(input).toHaveAccessibleDescription('Work address')
    expect(input).not.toHaveAttribute('aria-invalid')
  })

  it('announces the message as it appears', () => {
    const { rerender } = render(field(''))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    rerender(field('Required'))
    expect(screen.getByRole('alert')).toHaveTextContent('Required')
  })

  it("keeps the caller's own description and invalid state", () => {
    render(field('Required', { described: 'own', invalid: false }))
    const input = screen.getByRole('textbox')
    expect(input).toHaveAccessibleDescription('own note Work address Required')
    expect(input).toHaveAttribute('aria-invalid', 'false')
  })

  it('merges what is set on FormControl itself and follows a custom message id', () => {
    render(
      <FormField>
        <FormControl aria-describedby="own" aria-invalid="grammar">
          <input />
        </FormControl>
        <FormMessage id="custom">Required</FormMessage>
      </FormField>,
    )
    const input = screen.getByRole('textbox')
    expect(input).toHaveAttribute('aria-describedby', 'own custom')
    expect(input).toHaveAttribute('aria-invalid', 'grammar')
  })

  it('leaves a control with nothing to describe it unmarked', () => {
    render(
      <FormField>
        <FormControl>
          <input />
        </FormControl>
      </FormField>,
    )
    const input = screen.getByRole('textbox')
    expect(input).not.toHaveAttribute('aria-describedby')
    expect(input).not.toHaveAttribute('aria-invalid')
  })

  it('lets FormMessage work outside a field', () => {
    render(<FormMessage>Alone</FormMessage>)
    expect(screen.getByRole('alert')).toHaveTextContent('Alone')
  })
})

describe('FormControl without an element child', () => {
  it('renders nothing', () => {
    const { container } = render(
      <FormField>
        <FormControl />
      </FormField>,
    )
    expect(container.firstElementChild).toBeEmptyDOMElement()
  })
})

describe('FormField with more than one description', () => {
  const field = (counter: boolean): React.JSX.Element => (
    <FormField>
      <FormControl>
        <input />
      </FormControl>
      <FormDescription>Hint.</FormDescription>
      {counter && <FormDescription>Counter.</FormDescription>}
    </FormField>
  )

  it('describes the control by every mounted one, as they come and go', () => {
    const { rerender } = render(field(true))
    const input = screen.getByRole('textbox')
    expect(input).toHaveAccessibleDescription('Hint. Counter.')
    rerender(field(false))
    expect(input).toHaveAccessibleDescription('Hint.')
    rerender(field(true))
    expect(input).toHaveAccessibleDescription('Hint. Counter.')
  })
})
