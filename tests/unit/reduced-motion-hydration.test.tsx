import * as React from 'react'
import { act } from '@testing-library/react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { BrandSplash } from '@/components/ui/brand-splash'
import { ProgressLine } from '@/components/ui/progress-line'
import { ScrollReveal } from '@/components/ui/scroll-reveal'
import { SplitText } from '@/components/ui/split-text'
import { StaggerReveal } from '@/components/ui/stagger-reveal'
import { STATIC_REVEAL } from '@/lib/static-reveal'
import { compileTailwind, enclosingLayer } from './compile-tailwind'

class IntersectionObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

let root: Root | undefined

// happy-dom rejects Animation.finished when framer-motion cancels a WAAPI animation on unmount;
// without animate() it falls back to its JS animation loop (same as stagger-reveal.test.tsx).
let animateDescriptor: PropertyDescriptor | undefined

beforeAll(() => {
  animateDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')
  Reflect.deleteProperty(Element.prototype, 'animate')
})

afterAll(() => {
  if (animateDescriptor) Object.defineProperty(Element.prototype, 'animate', animateDescriptor)
})

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', IntersectionObserverStub)
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })),
  )
})

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const cases: readonly (readonly [string, React.ReactElement])[] = [
  [
    'ScrollReveal',
    <ScrollReveal key="s" staggerChildren>
      <p>a</p>
    </ScrollReveal>,
  ],
  [
    'StaggerReveal',
    <StaggerReveal key="t">
      <p>a</p>
    </StaggerReveal>,
  ],
  ['SplitText', <SplitText key="x" text="Hi" />],
  ['ProgressLine', <ProgressLine key="p" active />],
  [
    'BrandSplash',
    <BrandSplash key="b" wordmark="Cybond" splitIndex={2} onComplete={() => undefined} />,
  ],
]

describe('reduced motion across hydration', () => {
  it.each(cases)('%s hydrates server markup without a mismatch', (_name, element) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const container = document.createElement('div')
    container.innerHTML = renderToString(element)
    act(() => {
      root = hydrateRoot(container, element, { onRecoverableError: (e) => errors(e) })
    })
    expect(errors).not.toHaveBeenCalled()
  })

  it.each([
    ['ScrollReveal', <ScrollReveal key="s">a</ScrollReveal>],
    ['StaggerReveal', <StaggerReveal key="t">a</StaggerReveal>],
  ])('%s server markup does not depend on the preference', (_name, element) => {
    expect(renderToString(element)).toContain('translateY(')
  })

  it('SplitText server markup keeps the contiguous text and starts its glyphs hidden', () => {
    const html = renderToString(<SplitText text="Hi you" />)
    expect(html).toContain('Hi you')
    expect(html.match(/opacity:0/g)).toHaveLength(5)
  })
})

describe('STATIC_REVEAL', () => {
  it('outranks inline styles under reduced motion, without scripting and in print', async () => {
    const classes = STATIC_REVEAL.split(' ')
    const css = await compileTailwind(
      `@import 'tailwindcss' source(none);\n@source inline("${STATIC_REVEAL}");`,
    )
    const medias = new Set<string>()
    let important = 0
    css.walkDecls((decl) => {
      if (!decl.important || enclosingLayer(decl) !== 'utilities') return
      important += 1
      let parent = decl.parent
      while (parent && parent.type !== 'root') {
        if (parent.type === 'atrule' && 'name' in parent && parent.name === 'media') {
          medias.add(String((parent as unknown as { params: string }).params).replace(/\s/g, ''))
        }
        parent = parent.parent as typeof parent
      }
    })
    expect(important).toBe(classes.length)
    expect(medias).toEqual(
      new Set(['(prefers-reduced-motion:reduce)', '(scripting:none)', 'print']),
    )
  })
})
