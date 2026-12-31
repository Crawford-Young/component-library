import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { NumberInput } from './number-input'

describe('NumberInput', () => {
  it('renders decrement and increment buttons', () => {
    render(<NumberInput value={5} onChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Decrement' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Increment' })).toBeInTheDocument()
  })

  it('renders current value in the input', () => {
    render(<NumberInput value={42} onChange={vi.fn()} />)
    expect(screen.getByRole('spinbutton')).toHaveValue(42)
  })

  it('calls onChange with incremented value when + clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberInput value={5} onChange={onChange} step={1} />)
    await user.click(screen.getByRole('button', { name: 'Increment' }))
    expect(onChange).toHaveBeenCalledWith(6)
  })

  it('calls onChange with decremented value when − clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberInput value={5} onChange={onChange} step={1} />)
    await user.click(screen.getByRole('button', { name: 'Decrement' }))
    expect(onChange).toHaveBeenCalledWith(4)
  })

  it('respects custom step', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberInput value={0} onChange={onChange} step={5} />)
    await user.click(screen.getByRole('button', { name: 'Increment' }))
    expect(onChange).toHaveBeenCalledWith(5)
  })

  it('disables decrement at min boundary', () => {
    render(<NumberInput value={0} onChange={vi.fn()} min={0} />)
    expect(screen.getByRole('button', { name: 'Decrement' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('disables increment at max boundary', () => {
    render(<NumberInput value={10} onChange={vi.fn()} max={10} />)
    expect(screen.getByRole('button', { name: 'Increment' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('clamps decrement to min', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberInput value={1} onChange={onChange} min={0} step={5} />)
    await user.click(screen.getByRole('button', { name: 'Decrement' }))
    expect(onChange).toHaveBeenCalledWith(0)
  })

  it('clamps increment to max', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberInput value={9} onChange={onChange} max={10} step={5} />)
    await user.click(screen.getByRole('button', { name: 'Increment' }))
    expect(onChange).toHaveBeenCalledWith(10)
  })

  it('calls onChange when input value changes to valid number', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberInput value={0} onChange={onChange} />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.type(input, '7')
    expect(onChange).toHaveBeenCalledWith(7)
  })

  it('does not call onChange when input value is not a valid number', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<NumberInput value={5} onChange={onChange} />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    const callsAfterClear = onChange.mock.calls.length
    expect(onChange).toHaveBeenCalledTimes(callsAfterClear)
  })

  it('disables all controls when disabled prop is true', () => {
    render(<NumberInput value={5} onChange={vi.fn()} disabled />)
    expect(screen.getByRole('button', { name: 'Decrement' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Increment' })).toBeDisabled()
    expect(screen.getByRole('spinbutton')).toBeDisabled()
  })

  it('forwards ref to the input element', () => {
    const ref = createRef<HTMLInputElement>()
    render(<NumberInput value={3} onChange={vi.fn()} ref={ref} />)
    expect(ref.current?.tagName).toBe('INPUT')
  })

  it('merges custom className on the wrapper', () => {
    const { container } = render(<NumberInput value={0} onChange={vi.fn()} className="w-32" />)
    expect((container.firstChild as HTMLElement).className).toContain('w-32')
  })
})

describe('allowEmpty', () => {
  it('renders an empty input with placeholder when value is undefined', () => {
    render(
      <NumberInput
        allowEmpty
        aria-label="Repeat count"
        placeholder="Forever"
        value={undefined}
        onChange={vi.fn()}
        min={2}
      />,
    )
    const input = screen.getByLabelText('Repeat count')
    expect(input).toHaveValue(null)
    expect(input).toHaveAttribute('placeholder', 'Forever')
  })

  it('clearing the field emits undefined', async () => {
    const onChange = vi.fn()
    render(<NumberInput allowEmpty aria-label="n" value={5} onChange={onChange} min={2} />)
    await userEvent.clear(screen.getByLabelText('n'))
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })

  it('typing into a blank field emits the parsed number', () => {
    const onChange = vi.fn()
    render(<NumberInput allowEmpty aria-label="n" value={undefined} onChange={onChange} min={2} />)
    fireEvent.change(screen.getByLabelText('n'), { target: { value: '7' } })
    expect(onChange).toHaveBeenLastCalledWith(7)
  })

  it('increment from blank emits min', async () => {
    const onChange = vi.fn()
    render(<NumberInput allowEmpty aria-label="n" value={undefined} onChange={onChange} min={2} />)
    await userEvent.click(screen.getByRole('button', { name: 'Increment' }))
    expect(onChange).toHaveBeenLastCalledWith(2)
  })

  it('decrement from blank emits min', async () => {
    const onChange = vi.fn()
    render(<NumberInput allowEmpty aria-label="n" value={undefined} onChange={onChange} min={2} />)
    await userEvent.click(screen.getByRole('button', { name: 'Decrement' }))
    expect(onChange).toHaveBeenLastCalledWith(2)
  })

  it('stepper from blank with no min emits 0', async () => {
    const onChange = vi.fn()
    render(<NumberInput allowEmpty aria-label="n" value={undefined} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Increment' }))
    expect(onChange).toHaveBeenLastCalledWith(0)
  })

  it('decrement from blank with no min emits 0', async () => {
    const onChange = vi.fn()
    render(<NumberInput allowEmpty aria-label="n" value={undefined} onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Decrement' }))
    expect(onChange).toHaveBeenLastCalledWith(0)
  })

  it('steppers are enabled at blank even with min/max set', () => {
    render(
      <NumberInput
        allowEmpty
        aria-label="n"
        value={undefined}
        onChange={vi.fn()}
        min={2}
        max={9}
      />,
    )
    expect(screen.getByRole('button', { name: 'Decrement' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Increment' })).toBeEnabled()
  })

  it('without allowEmpty, clearing does not emit (existing behavior preserved)', async () => {
    const onChange = vi.fn()
    render(<NumberInput aria-label="n" value={5} onChange={onChange} min={2} />)
    await userEvent.clear(screen.getByLabelText('n'))
    expect(onChange).not.toHaveBeenCalledWith(undefined)
  })

  it('sets the value in tabular figures (#649)', () => {
    render(<NumberInput value={5} onChange={() => {}} aria-label="Count" />)
    expect(screen.getByRole('spinbutton')).toHaveClass('tabular-nums')
  })
})

function Controlled({
  initial = 5,
  onChange,
  ...props
}: {
  readonly initial?: number
  readonly onChange?: (value: number) => void
  readonly min?: number
  readonly max?: number
  readonly onBlur?: () => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <NumberInput
        aria-label="n"
        {...props}
        value={value}
        onChange={(next: number) => {
          onChange?.(next)
          setValue(next)
        }}
      />
      <button type="button" onClick={() => setValue(3)}>
        external
      </button>
    </>
  )
}

describe('typing', () => {
  it('can be cleared and retyped', async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    expect(input).toHaveValue(null)
    await user.type(input, '7')
    expect(input).toHaveValue(7)
  })

  it('returns to the value when left empty', async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.tab()
    expect(input).toHaveValue(5)
  })

  it('clamps a typed value above max on blur, not while typing', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled max={10} onChange={onChange} />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.type(input, '525')
    expect(input).toHaveValue(525)
    await user.tab()
    expect(input).toHaveValue(10)
    expect(onChange).toHaveBeenLastCalledWith(10)
  })

  it('clamps a typed value below min on blur', async () => {
    const user = userEvent.setup()
    render(<Controlled min={3} />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.type(input, '1')
    await user.tab()
    expect(input).toHaveValue(3)
  })

  it('leaves an untouched out-of-range value alone on blur', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled initial={50} max={10} onChange={onChange} />)
    await user.click(screen.getByRole('spinbutton'))
    await user.tab()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows an outside change over what was typed', async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    fireEvent.click(screen.getByRole('button', { name: 'external' }))
    expect(input).toHaveValue(3)
  })

  it('a stepper replaces what was typed', async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    fireEvent.click(screen.getByRole('button', { name: 'Increment' }))
    expect(input).toHaveValue(6)
  })

  it("keeps the caller's onBlur", async () => {
    const user = userEvent.setup()
    const onBlur = vi.fn()
    render(<Controlled onBlur={onBlur} />)
    await user.click(screen.getByRole('spinbutton'))
    await user.tab()
    expect(onBlur).toHaveBeenCalledOnce()
  })
})

describe('stepper at a limit', () => {
  it.each([
    ['Increment', { max: 6 }],
    ['Decrement', { min: 4 }],
  ])('%s keeps focus and does nothing more', async (name, bounds) => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Controlled {...bounds} onChange={onChange} />)
    const button = screen.getByRole('button', { name })
    button.focus()
    await user.keyboard('{Enter}')
    await user.keyboard('{Enter}')
    expect(button).toHaveFocus()
    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toBeEnabled()
    expect(onChange).toHaveBeenCalledOnce()
  })
})

describe('NumberInput left empty', () => {
  it('stays empty on blur, unclamped', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <NumberInput allowEmpty aria-label="n" min={1} value={5} onChange={onChange} />,
    )
    const input = screen.getByRole('spinbutton')
    fireEvent.change(input, { target: { value: '' } })
    rerender(
      <NumberInput allowEmpty aria-label="n" min={1} value={undefined} onChange={onChange} />,
    )
    fireEvent.blur(input)
    expect(input).toHaveValue(null)
    expect(onChange).toHaveBeenCalledExactlyOnceWith(undefined)
  })
})

describe('NumberInput with a parent that does not take what was typed', () => {
  function Mapped({ map }: { readonly map: (next: number) => number }) {
    const [value, setValue] = useState(3)
    return <NumberInput aria-label="n" value={value} onChange={(next) => setValue(map(next))} />
  }

  it.each([
    ['ignores it', () => 3, '9'],
    ['rounds it back to the same value', Math.round, '3.2'],
  ])('shows the value at once when the parent %s', (_how, map, typed) => {
    render(<Mapped map={map} />)
    const input = screen.getByRole('spinbutton')
    fireEvent.change(input, { target: { value: typed } })
    expect(input).toHaveDisplayValue('3')
  })

  it('keeps what was typed when the parent takes it', () => {
    render(<Mapped map={(next) => next} />)
    const input = screen.getByRole('spinbutton')
    fireEvent.change(input, { target: { value: '7.0' } })
    expect(input).toHaveDisplayValue('7.0')
  })
})

describe('NumberInput cleared to blank', () => {
  it('stays blank on blur and sends nothing more', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    function Blankable() {
      const [value, setValue] = useState<number | undefined>(5)
      return (
        <NumberInput
          allowEmpty
          aria-label="n"
          min={2}
          value={value}
          onChange={(next) => {
            onChange(next)
            setValue(next)
          }}
        />
      )
    }
    render(<Blankable />)
    const input = screen.getByRole('spinbutton')
    await user.clear(input)
    await user.tab()
    expect(input).toHaveValue(null)
    expect(onChange.mock.calls).toEqual([[undefined]])
  })
})
