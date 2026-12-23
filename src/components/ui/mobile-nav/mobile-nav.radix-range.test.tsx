import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type * as DialogPrimitive from '@radix-ui/react-dialog'
import { MobileNav, MobileNavContent } from './mobile-nav'

/*
 * Our range starts at @radix-ui/react-dialog 1.1.15, which points `aria-describedby` at a
 * description by default and warns when there is none. The installed version no longer does, so
 * this stands in for that default.
 */
vi.mock('@radix-ui/react-dialog', async (importOriginal) => {
  const actual = await importOriginal<typeof DialogPrimitive>()
  return {
    ...actual,
    Content: (props: React.ComponentProps<typeof DialogPrimitive.Content>) => (
      <actual.Content aria-describedby="missing-description" {...props} />
    ),
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
})

it('points at no description with a Radix version that does so by default', () => {
  // Happy DOM's window is 1024px wide, where the menu is not shown.
  vi.stubGlobal('matchMedia', undefined)
  render(
    <MobileNav defaultOpen>
      <MobileNavContent />
    </MobileNav>,
  )
  expect(screen.getByRole('dialog', { name: 'Menu' })).not.toHaveAttribute('aria-describedby')
})
