import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NativeSelect } from './native-select'

describe('NativeSelect', () => {
  it('turns the native look off and keeps the ref, classes and change event', async () => {
    const ref = React.createRef<HTMLSelectElement>()
    const onChange = vi.fn()
    const { container } = render(
      <NativeSelect
        ref={ref}
        aria-label="Size"
        className="text-xs"
        wrapperClassName="shrink-0"
        onChange={onChange}
      >
        <option value="s">Small</option>
        <option value="l">Large</option>
      </NativeSelect>,
    )
    const select = screen.getByRole('combobox', { name: 'Size' })
    expect(ref.current).toBe(select)
    expect(select).toHaveClass('appearance-none', 'text-xs')
    expect(container.firstElementChild).toHaveClass('relative', 'shrink-0')

    await userEvent.selectOptions(select, 'l')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(select).toHaveValue('l')
  })

  it('hides its chevron from assistive tech and from the pointer', () => {
    const { container } = render(<NativeSelect aria-label="Size" />)
    const chevron = container.querySelector('svg')
    expect(chevron).toHaveAttribute('aria-hidden', 'true')
    expect(chevron).toHaveClass('pointer-events-none')
  })
})
