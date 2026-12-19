import { expect, it } from 'vitest'
import type { AppShellProps } from '@/index'

// #575: the props interface is part of the public barrel; tsc pins the import.
it('exports AppShellProps from the barrel', () => {
  const props: Pick<AppShellProps, 'className'> = { className: 'x' }
  expect(props.className).toBe('x')
})
