import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from './alert'

describe('Alert', () => {
  it('renders with role alert', () => {
    render(<Alert>content</Alert>)
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })

  it('renders children', () => {
    render(<Alert>hello</Alert>)
    expect(screen.getByText('hello')).toBeInTheDocument()
  })

  it('has left border class by default', () => {
    render(<Alert />)
    expect(screen.getByRole('alert').className).toContain('border-l-')
  })

  it.each([
    ['default', 'border-border'],
    ['success', 'border-success'],
    ['warning', 'border-warning'],
    ['destructive', 'border-destructive'],
    ['info', 'border-info'],
  ] as const)('renders %s variant with correct border class', (variant, expectedClass) => {
    render(<Alert variant={variant} />)
    expect(screen.getByRole('alert').className).toContain(expectedClass)
  })

  it.each([
    ['success', 'text-success-text'],
    ['warning', 'text-warning-text'],
    ['destructive', 'text-destructive-text'],
    ['info', 'text-info-text'],
  ] as const)(
    'lifts nested descriptions to foreground and scopes links/link buttons for %s variant',
    (variant, toneText) => {
      render(
        <Alert variant={variant}>
          <div>
            <AlertTitle>Heading</AlertTitle>
            <AlertDescription>
              Nested copy <a href="#retry">Retry</a>
            </AlertDescription>
          </div>
        </Alert>,
      )
      const tokens = screen.getByRole('alert').className.split(/\s+/)
      expect(tokens).toContain('[&_p]:text-foreground')
      expect(tokens).toContain(`[&_a:not([class*=bg-])]:${toneText}`)
      expect(tokens).toContain(`dark:[&_a:not([class*=bg-])]:${toneText}`)
      expect(tokens).toContain('[&_a:not([class*=bg-])]:underline')
      expect(tokens).toContain('[&_a:not([class*=bg-])]:underline-offset-4')
      expect(tokens).not.toContain(`[&_a]:${toneText}`)
      expect(tokens).not.toContain('[&_a]:underline')
      expect(tokens).toContain(`[&_button.underline-offset-4]:${toneText}`)
      expect(tokens).toContain(`dark:[&_button.underline-offset-4]:${toneText}`)
      expect(tokens).toContain('[&_button.underline-offset-4]:underline')
    },
  )

  it('matches plain anchors and link buttons without clobbering button-styled anchors', () => {
    render(
      <Alert variant="destructive">
        <AlertDescription>
          <a href="#help">Plain link</a>
          <Button asChild variant="link">
            <a href="#docs">Link button anchor</a>
          </Button>
          <Button variant="link">Retry setup</Button>
          <Button asChild>
            <a href="#primary">Primary CTA</a>
          </Button>
          <Button asChild variant="destructive">
            <a href="#danger">Danger CTA</a>
          </Button>
          <Button asChild variant="outline">
            <a href="#outline">Outline CTA</a>
          </Button>
          <Button asChild variant="secondary">
            <a href="#secondary">Secondary CTA</a>
          </Button>
          <Button asChild variant="ghost">
            <a href="#ghost">Ghost CTA</a>
          </Button>
        </AlertDescription>
      </Alert>,
    )
    const alert = screen.getByRole('alert')
    const matchedAnchors = Array.from(alert.querySelectorAll('a:not([class*=bg-])')).map(
      (el) => el.textContent,
    )
    expect(matchedAnchors).toEqual(['Plain link', 'Link button anchor'])
    const matchedLinkButtons = Array.from(alert.querySelectorAll('button.underline-offset-4')).map(
      (el) => el.textContent,
    )
    expect(matchedLinkButtons).toEqual(['Retry setup'])
  })

  it('merges custom className', () => {
    render(<Alert className="my-class" />)
    expect(screen.getByRole('alert').className).toContain('my-class')
  })

  it('forwards ref', () => {
    const ref = { current: null as HTMLDivElement | null }
    render(<Alert ref={ref} />)
    expect(ref.current).toBeInstanceOf(HTMLDivElement)
  })
})

describe('AlertTitle', () => {
  it('renders children', () => {
    render(<AlertTitle>Title text</AlertTitle>)
    expect(screen.getByText('Title text')).toBeInTheDocument()
  })

  it('applies font-semibold class', () => {
    const { container } = render(<AlertTitle>T</AlertTitle>)
    expect((container.firstChild as HTMLElement).className).toContain('font-semibold')
  })

  it('forwards ref', () => {
    const ref = { current: null as HTMLHeadingElement | null }
    render(<AlertTitle ref={ref}>T</AlertTitle>)
    expect(ref.current).toBeInstanceOf(HTMLHeadingElement)
  })
})

describe('AlertDescription', () => {
  it('renders children', () => {
    render(<AlertDescription>Desc text</AlertDescription>)
    expect(screen.getByText('Desc text')).toBeInTheDocument()
  })

  it('applies text-sm class', () => {
    const { container } = render(<AlertDescription>D</AlertDescription>)
    expect((container.firstChild as HTMLElement).className).toContain('text-sm')
  })

  it('forwards ref', () => {
    const ref = { current: null as HTMLParagraphElement | null }
    render(<AlertDescription ref={ref}>D</AlertDescription>)
    expect(ref.current).toBeInstanceOf(HTMLParagraphElement)
  })
})
