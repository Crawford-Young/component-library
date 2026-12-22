import { render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it } from 'vitest'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card'

describe('Card', () => {
  it('renders children', () => {
    render(<Card>card body</Card>)
    expect(screen.getByText('card body')).toBeInTheDocument()
  })

  it('applies base classes', () => {
    render(<Card>content</Card>)
    const card = screen.getByText('content')
    expect(card.className).toContain('rounded-xl')
    expect(card.className).toContain('border')
  })

  it('publishes its surface for opaque children (a pinned DataTable column)', () => {
    render(<Card>content</Card>)
    expect(screen.getByText('content')).toHaveClass('bg-card', '[--panel-surface:var(--surface)]')
  })

  it('merges custom className', () => {
    render(<Card className="custom">content</Card>)
    expect(screen.getByText('content').className).toContain('custom')
  })

  it('forwards ref', () => {
    function Wrapper() {
      const ref = useRef<HTMLDivElement>(null)
      return <Card ref={ref}>content</Card>
    }
    render(<Wrapper />)
    expect(screen.getByText('content')).toBeInTheDocument()
  })
})

describe('CardHeader', () => {
  it('renders children', () => {
    render(<CardHeader>header</CardHeader>)
    expect(screen.getByText('header')).toBeInTheDocument()
  })

  it('applies padding classes', () => {
    render(<CardHeader>header</CardHeader>)
    expect(screen.getByText('header').className).toContain('p-6')
  })
})

describe('CardTitle', () => {
  it('renders as h3', () => {
    render(<CardTitle>Title</CardTitle>)
    const el = screen.getByText('Title')
    expect(el.tagName).toBe('H3')
  })

  it('applies font classes', () => {
    render(<CardTitle>Title</CardTitle>)
    const el = screen.getByText('Title')
    expect(el.className).toContain('font-semibold')
  })
})

describe('CardDescription', () => {
  it('renders children', () => {
    render(<CardDescription>desc</CardDescription>)
    expect(screen.getByText('desc')).toBeInTheDocument()
  })

  it('applies muted text class', () => {
    render(<CardDescription>desc</CardDescription>)
    expect(screen.getByText('desc').className).toContain('text-muted-foreground')
  })
})

describe('CardContent', () => {
  it('renders children', () => {
    render(<CardContent>body</CardContent>)
    expect(screen.getByText('body')).toBeInTheDocument()
  })

  it('applies padding', () => {
    render(<CardContent>body</CardContent>)
    expect(screen.getByText('body').className).toContain('p-6')
  })
})

describe('CardFooter', () => {
  it('renders children', () => {
    render(<CardFooter>footer</CardFooter>)
    expect(screen.getByText('footer')).toBeInTheDocument()
  })

  it('applies flex and padding', () => {
    render(<CardFooter>footer</CardFooter>)
    const el = screen.getByText('footer')
    expect(el.className).toContain('flex')
    expect(el.className).toContain('p-6')
  })

  describe('size', () => {
    function Full({ size }: { size?: 'default' | 'compact' }) {
      return (
        <Card size={size}>
          <CardHeader>h</CardHeader>
          <CardContent>c</CardContent>
          <CardFooter>f</CardFooter>
        </Card>
      )
    }

    it('default keeps p-6 on header, content and footer', () => {
      render(<Full />)
      expect(screen.getByText('h').className).toContain('p-6')
      expect(screen.getByText('c').className).toContain('p-6 pt-0')
      expect(screen.getByText('f').className).toContain('p-6 pt-0')
    })

    it('compact uses p-4 throughout', () => {
      render(<Full size="compact" />)
      for (const t of ['h', 'c', 'f']) {
        const cls = screen.getByText(t).className
        expect(cls).toContain('p-4')
        expect(cls).not.toContain('p-6')
      }
      expect(screen.getByText('c').className).toContain('pt-0')
    })

    it('a default card nested in a compact one is default', () => {
      render(
        <Card size="compact">
          <Card>
            <CardContent>inner</CardContent>
          </Card>
        </Card>,
      )
      expect(screen.getByText('inner').className).toContain('p-6')
    })

    it('parts outside a Card use default padding', () => {
      render(<CardContent>solo</CardContent>)
      expect(screen.getByText('solo').className).toContain('p-6')
    })

    it('does not leak size onto the DOM', () => {
      render(<Full size="compact" />)
      expect(screen.getByText('h').parentElement).not.toHaveAttribute('size')
    })
  })
})
