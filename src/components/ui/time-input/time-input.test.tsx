import * as React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TimeInput } from './time-input'

function setup(value: string, onChange = vi.fn()) {
  render(<TimeInput value={value} onChange={onChange} label="Start" id="test-time" />)
  return { onChange }
}

describe('TimeInput', () => {
  // --- parsing ---

  it('parses midnight (00:00) as 12:00 AM', () => {
    setup('00:00')
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '12',
    )
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('00')
    expect(screen.getByRole('button', { name: 'AM' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'PM' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('parses noon (12:00) as 12:00 PM', () => {
    setup('12:00')
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '12',
    )
    expect(screen.getByRole('button', { name: 'PM' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('parses 09:30 as 9:30 AM', () => {
    setup('09:30')
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '9',
    )
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('30')
    expect(screen.getByRole('button', { name: 'AM' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('parses 13:45 as 1:45 PM', () => {
    setup('13:45')
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '1',
    )
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('45')
    expect(screen.getByRole('button', { name: 'PM' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('parses 23:59 as 11:59 PM', () => {
    setup('23:59')
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '11',
    )
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('59')
    expect(screen.getByRole('button', { name: 'PM' })).toHaveAttribute('aria-pressed', 'true')
  })

  // --- hour spinner ---

  it('increment hour calls onChange with +1 hour', async () => {
    const { onChange } = setup('09:00')
    await userEvent.click(screen.getByRole('button', { name: 'Increment hour' }))
    expect(onChange).toHaveBeenCalledWith('10:00')
  })

  it('decrement hour calls onChange with -1 hour', async () => {
    const { onChange } = setup('09:00')
    await userEvent.click(screen.getByRole('button', { name: 'Decrement hour' }))
    expect(onChange).toHaveBeenCalledWith('08:00')
  })

  it('hour wraps from 12 to 1 on increment', async () => {
    const { onChange } = setup('12:00')
    await userEvent.click(screen.getByRole('button', { name: 'Increment hour' }))
    expect(onChange).toHaveBeenCalledWith('13:00')
  })

  it('hour wraps from 1 to 12 on decrement', async () => {
    const { onChange } = setup('01:00')
    await userEvent.click(screen.getByRole('button', { name: 'Decrement hour' }))
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  it('typing a valid hour calls onChange with new 24h string', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '11' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(hourInput)
    expect(onChange).toHaveBeenCalledWith('11:00')
  })

  // --- minute spinner ---

  it('increment minute calls onChange with +1 minute', async () => {
    const { onChange } = setup('09:00')
    await userEvent.click(screen.getByRole('button', { name: 'Increment minute' }))
    expect(onChange).toHaveBeenCalledWith('09:01')
  })

  it('decrement minute calls onChange with -1 minute', async () => {
    const { onChange } = setup('09:30')
    await userEvent.click(screen.getByRole('button', { name: 'Decrement minute' }))
    expect(onChange).toHaveBeenCalledWith('09:29')
  })

  it('minute wraps from 59 to 0 on increment', async () => {
    const { onChange } = setup('09:59')
    await userEvent.click(screen.getByRole('button', { name: 'Increment minute' }))
    expect(onChange).toHaveBeenCalledWith('09:00')
  })

  it('minute wraps from 0 to 59 on decrement', async () => {
    const { onChange } = setup('09:00')
    await userEvent.click(screen.getByRole('button', { name: 'Decrement minute' }))
    expect(onChange).toHaveBeenCalledWith('09:59')
  })

  it('typing a valid minute calls onChange with new 24h string', () => {
    const { onChange } = setup('09:00')
    const minInput = screen.getByRole('spinbutton', { name: 'Start minute' })
    fireEvent.change(minInput, { target: { value: '45' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(minInput)
    expect(onChange).toHaveBeenCalledWith('09:45')
  })

  // --- AM/PM ---

  it('clicking PM when AM converts to PM', async () => {
    const { onChange } = setup('09:00')
    await userEvent.click(screen.getByRole('button', { name: 'PM' }))
    expect(onChange).toHaveBeenCalledWith('21:00')
  })

  it('clicking AM when PM converts to AM', async () => {
    const { onChange } = setup('21:00')
    await userEvent.click(screen.getByRole('button', { name: 'AM' }))
    expect(onChange).toHaveBeenCalledWith('09:00')
  })

  it('12:00 AM → click PM → 12:00 (noon)', async () => {
    const { onChange } = setup('00:00')
    await userEvent.click(screen.getByRole('button', { name: 'PM' }))
    expect(onChange).toHaveBeenCalledWith('12:00')
  })

  it('12:00 PM → click AM → 00:00 (midnight)', async () => {
    const { onChange } = setup('12:00')
    await userEvent.click(screen.getByRole('button', { name: 'AM' }))
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  // --- disabled ---

  it('disabled state disables all buttons and inputs', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} disabled />)
    screen.getAllByRole('button').forEach((btn) => expect(btn).toBeDisabled())
    screen.getAllByRole('spinbutton').forEach((inp) => expect(inp).toBeDisabled())
  })

  // --- id + label props ---

  it('id prop is applied to hour input', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} id="my-time" label="Start" />)
    expect(document.getElementById('my-time')).not.toBeNull()
    expect(document.getElementById('my-time')).toHaveAttribute('type', 'text')
  })

  it('label prop prefixes aria-labels on spinbuttons', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} label="End" />)
    expect(screen.getByRole('spinbutton', { name: 'End hour' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'End minute' })).toBeInTheDocument()
  })

  it('renders fallback aria-labels when no label prop', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} />)
    expect(screen.getByRole('spinbutton', { name: 'Hour' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Minute' })).toBeInTheDocument()
  })

  // --- minute 2-digit display ---

  it('minute displays with leading zero (09:05 shows 05)', () => {
    setup('09:05')
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('05')
  })

  it('minute displays 00 for zero minutes', () => {
    setup('09:00')
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('00')
  })

  // --- wheel scroll ---

  it('wheel up on hour increments hour and prevents page scroll', () => {
    const { onChange } = setup('09:00')
    const spy = vi.spyOn(Event.prototype, 'preventDefault')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('10:00')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('wheel down on hour decrements hour', () => {
    const { onChange } = setup('09:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('08:00')
  })

  it('wheel up on minute increments minute and prevents page scroll', () => {
    const { onChange } = setup('09:00')
    const spy = vi.spyOn(Event.prototype, 'preventDefault')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start minute' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('09:01')
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('wheel down on minute decrements minute', () => {
    const { onChange } = setup('09:30')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start minute' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('09:29')
  })

  it('wheel up on hour wraps 12 → 1', () => {
    const { onChange } = setup('12:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('13:00')
  })

  it('wheel down on hour wraps 1 → 12', () => {
    const { onChange } = setup('01:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  it('wheel up on minute wraps 59 → 0', () => {
    const { onChange } = setup('09:59')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start minute' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('09:00')
  })

  it('wheel down on minute wraps 0 → 59', () => {
    const { onChange } = setup('09:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start minute' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('09:59')
  })

  // --- 24h mode ---

  it('24h: parses 00:00 as hour 00', () => {
    render(<TimeInput value="00:00" onChange={vi.fn()} label="Start" use24h />)
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '00',
    )
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('00')
  })

  it('24h: parses 13:45 as hour 13, minute 45', () => {
    render(<TimeInput value="13:45" onChange={vi.fn()} label="Start" use24h />)
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '13',
    )
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('45')
  })

  it('24h: parses 23:59 as hour 23', () => {
    render(<TimeInput value="23:59" onChange={vi.fn()} label="Start" use24h />)
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '23',
    )
  })

  it('24h: no AM/PM buttons rendered', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} use24h />)
    expect(screen.queryByRole('button', { name: 'AM' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'PM' })).toBeNull()
  })

  it('24h: increment hour emits padded string', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Increment hour' }))
    expect(onChange).toHaveBeenCalledWith('10:00')
  })

  it('24h: decrement hour emits padded string', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="13:30" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Decrement hour' }))
    expect(onChange).toHaveBeenCalledWith('12:30')
  })

  it('24h: increment hour wraps 23 → 00', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="23:00" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Increment hour' }))
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  it('24h: decrement hour wraps 00 → 23', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="00:00" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Decrement hour' }))
    expect(onChange).toHaveBeenCalledWith('23:00')
  })

  it('24h: wheel up on hour increments', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('10:00')
  })

  it('24h: wheel down on hour decrements', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('08:00')
  })

  it('24h: wheel up on hour wraps 23 → 00', () => {
    const onChange = vi.fn()
    render(<TimeInput value="23:00" onChange={onChange} label="Start" use24h />)
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  it('24h: wheel down on hour wraps 00 → 23', () => {
    const onChange = vi.fn()
    render(<TimeInput value="00:00" onChange={onChange} label="Start" use24h />)
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('23:00')
  })

  it('24h: typing a valid hour emits correct string on blur', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '21' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(hourInput)
    expect(onChange).toHaveBeenCalledWith('21:00')
  })

  // --- edge: PM hours increment/decrement ---

  it('increment hour in PM: 11 PM → 12 AM (auto-switch PM→AM)', async () => {
    const { onChange } = setup('23:00')
    await userEvent.click(screen.getByRole('button', { name: 'Increment hour' }))
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  it('decrement hour in PM: 12 PM → 11 AM (auto-switch PM→AM)', async () => {
    const { onChange } = setup('12:00')
    await userEvent.click(screen.getByRole('button', { name: 'Decrement hour' }))
    expect(onChange).toHaveBeenCalledWith('11:00')
  })

  // --- commit on blur / 24h input in 12h mode ---

  it('typing intermediate value does not call onChange until blur', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '1' } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('typing 17 in 12h mode sets 5 PM on blur', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '17' } })
    fireEvent.blur(hourInput)
    expect(onChange).toHaveBeenCalledWith('17:00')
  })

  it('typing 13 in 12h mode sets 1 PM on blur', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '13' } })
    fireEvent.blur(hourInput)
    expect(onChange).toHaveBeenCalledWith('13:00')
  })

  it('typing 0 in 12h mode sets 12 AM (midnight) on blur', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '0' } })
    fireEvent.blur(hourInput)
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  it('invalid hour reverts to previous value on blur', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: 'abc' } })
    fireEvent.blur(hourInput)
    expect(onChange).not.toHaveBeenCalled()
    expect((hourInput as HTMLInputElement).value).toBe('9')
  })

  it('typing Enter on hour commits value', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '11' } })
    fireEvent.keyDown(hourInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('11:00')
  })

  it('typing Enter on minute commits value', () => {
    const { onChange } = setup('09:00')
    const minInput = screen.getByRole('spinbutton', { name: 'Start minute' })
    fireEvent.change(minInput, { target: { value: '30' } })
    fireEvent.keyDown(minInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('09:30')
  })

  it('invalid minute reverts to previous value on blur', () => {
    const { onChange } = setup('09:00')
    const minInput = screen.getByRole('spinbutton', { name: 'Start minute' })
    fireEvent.change(minInput, { target: { value: '99' } })
    fireEvent.blur(minInput)
    expect(onChange).not.toHaveBeenCalled()
    expect((minInput as HTMLInputElement).value).toBe('00')
  })

  // --- focus handlers ---

  it('focusing hour input does not call onChange', () => {
    const { onChange } = setup('09:00')
    fireEvent.focus(screen.getByRole('spinbutton', { name: 'Start hour' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('focusing minute input does not call onChange', () => {
    const { onChange } = setup('09:00')
    fireEvent.focus(screen.getByRole('spinbutton', { name: 'Start minute' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not sync hour display while hour input is focused on prop update', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <TimeInput value="09:00" onChange={onChange} label="Start" id="test-time" />,
    )
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.focus(hourInput)
    rerender(<TimeInput value="10:00" onChange={onChange} label="Start" id="test-time" />)
    expect((hourInput as HTMLInputElement).value).toBe('9')
  })

  it('does not sync minute display while minute input is focused on prop update', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <TimeInput value="09:00" onChange={onChange} label="Start" id="test-time" />,
    )
    const minInput = screen.getByRole('spinbutton', { name: 'Start minute' })
    fireEvent.focus(minInput)
    rerender(<TimeInput value="09:30" onChange={onChange} label="Start" id="test-time" />)
    expect((minInput as HTMLInputElement).value).toBe('00')
  })

  it('non-Enter keydown on hour input does not commit', () => {
    const { onChange } = setup('09:00')
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: '11' } })
    fireEvent.keyDown(hourInput, { key: 'Tab' })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('non-Enter keydown on minute input does not commit', () => {
    const { onChange } = setup('09:00')
    const minInput = screen.getByRole('spinbutton', { name: 'Start minute' })
    fireEvent.change(minInput, { target: { value: '30' } })
    fireEvent.keyDown(minInput, { key: 'Tab' })
    expect(onChange).not.toHaveBeenCalled()
  })

  // --- 24h minute increment ---

  it('24h: increment minute emits padded string', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Increment minute' }))
    expect(onChange).toHaveBeenCalledWith('09:01')
  })

  it('24h: increment minute wraps 59 → 00', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:59" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Increment minute' }))
    expect(onChange).toHaveBeenCalledWith('09:00')
  })

  it('24h: decrement minute emits padded string', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:30" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Decrement minute' }))
    expect(onChange).toHaveBeenCalledWith('09:29')
  })

  it('24h: decrement minute wraps 0 → 59', async () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    await userEvent.click(screen.getByRole('button', { name: 'Decrement minute' }))
    expect(onChange).toHaveBeenCalledWith('09:59')
  })

  it('24h: wheel up on minute increments', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start minute' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('09:01')
  })

  it('24h: invalid hour reverts to padded value on blur', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    const hourInput = screen.getByRole('spinbutton', { name: 'Start hour' })
    fireEvent.change(hourInput, { target: { value: 'abc' } })
    fireEvent.blur(hourInput)
    expect(onChange).not.toHaveBeenCalled()
    expect((hourInput as HTMLInputElement).value).toBe('09')
  })

  it('24h: typing a valid minute emits correct string on blur', () => {
    const onChange = vi.fn()
    render(<TimeInput value="09:00" onChange={onChange} label="Start" use24h />)
    const minInput = screen.getByRole('spinbutton', { name: 'Start minute' })
    fireEvent.change(minInput, { target: { value: '45' } })
    fireEvent.blur(minInput)
    expect(onChange).toHaveBeenCalledWith('09:45')
  })

  // --- AM/PM auto-switch ---

  it('increment hour: 11 AM → 12 PM (auto-switch AM→PM)', async () => {
    const { onChange } = setup('11:00')
    await userEvent.click(screen.getByRole('button', { name: 'Increment hour' }))
    expect(onChange).toHaveBeenCalledWith('12:00')
  })

  it('decrement hour: 12 AM → 11 PM (auto-switch AM→PM)', async () => {
    const { onChange } = setup('00:00')
    await userEvent.click(screen.getByRole('button', { name: 'Decrement hour' }))
    expect(onChange).toHaveBeenCalledWith('23:00')
  })

  it('wheel up: 11 AM → 12 PM (auto-switch AM→PM)', () => {
    const { onChange } = setup('11:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('12:00')
  })

  it('wheel down: 12 PM → 11 AM (auto-switch PM→AM)', () => {
    const { onChange } = setup('12:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('11:00')
  })

  it('wheel up: 11 PM → 12 AM (auto-switch PM→AM)', () => {
    const { onChange } = setup('23:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: -1 })
    expect(onChange).toHaveBeenCalledWith('00:00')
  })

  it('wheel down: 12 AM → 11 PM (auto-switch AM→PM)', () => {
    const { onChange } = setup('00:00')
    fireEvent.wheel(screen.getByRole('spinbutton', { name: 'Start hour' }), { deltaY: 1 })
    expect(onChange).toHaveBeenCalledWith('23:00')
  })
})

describe('TimeInput aria wiring (#242)', () => {
  it('forwards aria-invalid and aria-describedby to both spinbuttons', () => {
    render(<TimeInput value="09:00" onChange={vi.fn()} aria-invalid aria-describedby="err" />)
    for (const name of ['Hour', 'Minute']) {
      const field = screen.getByRole('spinbutton', { name })
      expect(field).toHaveAttribute('aria-invalid', 'true')
      expect(field).toHaveAttribute('aria-describedby', 'err')
    }
  })

  it('names the pair as a group from aria-labelledby, and is no group without it', () => {
    const { rerender } = render(<TimeInput value="09:00" onChange={vi.fn()} />)
    expect(screen.queryByRole('group')).toBeNull()
    rerender(
      <>
        <span id="lbl">Start</span>
        <TimeInput value="09:00" onChange={vi.fn()} aria-labelledby="lbl" />
      </>,
    )
    expect(screen.getByRole('group', { name: 'Start' })).toBeInTheDocument()
  })
})

describe('TimeInput compact size (#249)', () => {
  const COARSE_HEIGHT = '[@media(pointer:coarse)]:min-h-11'

  it('narrows the number fields, steppers and AM/PM pills', () => {
    render(<TimeInput value="09:30" onChange={vi.fn()} size="compact" />)
    expect(screen.getByRole('spinbutton', { name: 'Hour' })).toHaveClass('w-7')
    expect(screen.getByRole('button', { name: 'Increment hour' })).toHaveClass('px-0.5')
    expect(screen.getByRole('button', { name: 'Increment hour' })).not.toHaveClass('px-1.5')
    expect(screen.getByRole('button', { name: 'AM' })).toHaveClass('px-1')
  })

  it('keeps every button at least 24px wide and grows them to 44px tall on coarse pointers', () => {
    render(<TimeInput value="09:30" onChange={vi.fn()} size="compact" />)
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveClass('min-w-6', COARSE_HEIGHT)
    }
  })

  it('leaves the default and md forms unchanged', () => {
    const { rerender } = render(<TimeInput value="09:30" onChange={vi.fn()} />)
    expect(screen.getByRole('spinbutton', { name: 'Hour' })).toHaveClass('w-8')
    expect(screen.getByRole('button', { name: 'AM' })).toHaveClass('px-1.5')
    expect(screen.getByRole('button', { name: 'Increment hour' }).className).not.toContain(
      COARSE_HEIGHT,
    )
    expect(screen.getByRole('button', { name: 'Increment hour' })).toHaveClass('px-1.5')
    rerender(<TimeInput value="09:30" onChange={vi.fn()} size="md" />)
    expect(screen.getByRole('spinbutton', { name: 'Hour' })).toHaveClass('w-9')
  })

  it('steps and toggles AM/PM like the other sizes', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TimeInput value="09:30" onChange={onChange} size="compact" />)
    await user.click(screen.getByRole('button', { name: 'Increment hour' }))
    expect(onChange).toHaveBeenLastCalledWith('10:30')
    await user.click(screen.getByRole('button', { name: 'PM' }))
    expect(onChange).toHaveBeenLastCalledWith('21:30')
  })

  it('has no AM/PM in 24h mode and still forwards the aria props', () => {
    render(
      <TimeInput
        value="21:30"
        onChange={vi.fn()}
        size="compact"
        use24h
        aria-invalid
        aria-describedby="err"
      />,
    )
    expect(screen.queryByRole('button', { name: 'AM' })).toBeNull()
    expect(screen.getByRole('spinbutton', { name: 'Minute' })).toHaveAttribute(
      'aria-describedby',
      'err',
    )
  })
})

describe('TimeInput spinbutton keys', () => {
  const field = (name: 'hour' | 'minute'): HTMLInputElement =>
    screen.getByRole('spinbutton', { name: `Start ${name}` })

  function Held({
    initial,
    use24h,
  }: {
    readonly initial: string
    readonly use24h?: boolean
  }): React.JSX.Element {
    const [value, setValue] = React.useState(initial)
    return (
      <>
        <TimeInput value={value} onChange={setValue} label="Start" use24h={use24h} />
        <output>{value}</output>
      </>
    )
  }

  it.each([
    ['09:30', 'hour', 'ArrowUp', '10:30'],
    ['09:30', 'hour', 'ArrowDown', '08:30'],
    ['11:30', 'hour', 'ArrowUp', '12:30'],
    ['00:30', 'hour', 'ArrowDown', '23:30'],
    ['09:59', 'minute', 'ArrowUp', '09:00'],
    ['21:00', 'minute', 'ArrowDown', '21:59'],
    ['15:30', 'hour', 'Home', '13:30'],
    ['15:30', 'hour', 'End', '12:30'],
    ['09:30', 'minute', 'Home', '09:00'],
    ['09:30', 'minute', 'End', '09:59'],
  ] as const)('12h %s: %s %s gives %s', (initial, name, key, expected) => {
    render(<Held initial={initial} />)
    field(name).focus()
    // fireEvent returns false when the default (page scroll, caret move) was prevented.
    expect(fireEvent.keyDown(field(name), { key })).toBe(false)
    expect(screen.getByRole('status')).toHaveTextContent(expected)
  })

  it.each([
    ['23:30', 'ArrowUp', '00:30', '00'],
    ['00:30', 'ArrowDown', '23:30', '23'],
    ['15:30', 'Home', '00:30', '00'],
    ['15:30', 'End', '23:30', '23'],
  ] as const)('24h %s: hour %s gives %s', (initial, key, expected, shown) => {
    render(<Held initial={initial} use24h />)
    field('hour').focus()
    fireEvent.keyDown(field('hour'), { key })
    expect(screen.getByRole('status')).toHaveTextContent(expected)
    expect(field('hour')).toHaveValue(shown)
  })

  it('shows each step in the focused field and keeps it on blur', () => {
    render(<Held initial="09:58" />)
    field('minute').focus()
    fireEvent.keyDown(field('minute'), { key: 'ArrowUp' })
    fireEvent.keyDown(field('minute'), { key: 'ArrowUp' })
    expect(field('minute')).toHaveValue('00')
    expect(field('minute')).toHaveAttribute('aria-valuenow', '0')
    fireEvent.blur(field('minute'))
    expect(screen.getByRole('status')).toHaveTextContent('09:00')
  })

  it('shows a wheel step in a focused field, so blur does not undo it', () => {
    render(<Held initial="09:30" />)
    field('hour').focus()
    fireEvent.wheel(field('hour'), { deltaY: -1 })
    expect(field('hour')).toHaveValue('10')
    fireEvent.blur(field('hour'))
    expect(screen.getByRole('status')).toHaveTextContent('10:30')
  })

  it('steps from a typed, not yet committed value', () => {
    render(<Held initial="09:30" />)
    field('hour').focus()
    fireEvent.change(field('hour'), { target: { value: '15' } })
    fireEvent.keyDown(field('hour'), { key: 'ArrowUp' })
    expect(screen.getByRole('status')).toHaveTextContent('16:30')
    fireEvent.change(field('minute'), { target: { value: '45' } })
    fireEvent.keyDown(field('minute'), { key: 'ArrowDown' })
    expect(screen.getByRole('status')).toHaveTextContent('16:44')
  })

  it('steps from the current value when the typed text is out of range', () => {
    render(<Held initial="09:30" />)
    field('hour').focus()
    fireEvent.change(field('hour'), { target: { value: 'x' } })
    fireEvent.keyDown(field('hour'), { key: 'ArrowUp' })
    fireEvent.change(field('minute'), { target: { value: '99' } })
    fireEvent.keyDown(field('minute'), { key: 'ArrowUp' })
    expect(screen.getByRole('status')).toHaveTextContent('10:31')
  })

  it('leaves other keys and modified arrows to the browser', () => {
    const { onChange } = setup('09:30')
    expect(fireEvent.keyDown(field('hour'), { key: 'ArrowLeft' })).toBe(true)
    expect(fireEvent.keyDown(field('hour'), { key: 'ArrowUp', ctrlKey: true })).toBe(true)
    expect(fireEvent.keyDown(field('minute'), { key: 'ArrowUp', altKey: true })).toBe(true)
    expect(fireEvent.keyDown(field('minute'), { key: 'Home', metaKey: true })).toBe(true)
    expect(fireEvent.keyDown(field('minute'), { key: 'End', shiftKey: true })).toBe(true)
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('TimeInput with a parent that refuses or clamps', () => {
  type Accept = (next: string, current: string) => string
  const NOON = '12:00'
  const EARLIEST = '09:00'
  const upToNoon: Accept = (next, current) => (next > NOON ? current : next)
  const fromNine: Accept = (next) => (next < EARLIEST ? EARLIEST : next)
  const ignore: Accept = (_next, current) => current

  function Parent({
    initial,
    accept,
    emitted,
    use24h,
  }: {
    readonly initial: string
    readonly accept: Accept
    readonly emitted: (next: string) => void
    readonly use24h?: boolean
  }): React.JSX.Element {
    const [value, setValue] = React.useState(initial)
    return (
      <>
        <TimeInput
          value={value}
          use24h={use24h}
          onChange={(next) => {
            emitted(next)
            setValue(accept(next, value))
          }}
        />
        <output>{value}</output>
      </>
    )
  }

  function mount(
    initial: string,
    accept: Accept,
    name: 'Hour' | 'Minute',
    use24h = false,
  ): { field: HTMLInputElement; emitted: ReturnType<typeof vi.fn> } {
    const emitted = vi.fn()
    render(<Parent initial={initial} accept={accept} emitted={emitted} use24h={use24h} />)
    const field = screen.getByRole<HTMLInputElement>('spinbutton', { name })
    act(() => field.focus())
    return { field, emitted }
  }

  const value = (): string | null => screen.getByRole('status').textContent

  type Send = (field: HTMLElement, up: boolean) => void
  const INPUTS: ReadonlyArray<readonly [string, Send]> = [
    ['wheel', (field, up) => void fireEvent.wheel(field, { deltaY: up ? -1 : 1 })],
    ['arrow', (field, up) => void fireEvent.keyDown(field, { key: up ? 'ArrowUp' : 'ArrowDown' })],
  ]

  describe.each(INPUTS)('%s steps', (_input, send) => {
    it.each([
      ['refused hour, 12h', '11:30', upToNoon, 'Hour', false, true, '12:30', '11', '11:30'],
      ['refused hour, 24h', '12:00', upToNoon, 'Hour', true, true, '13:00', '12', '12:00'],
      ['refused minute, 12h', '12:00', upToNoon, 'Minute', false, true, '12:01', '00', '12:00'],
      ['refused minute, 24h', '12:00', upToNoon, 'Minute', true, true, '12:01', '00', '12:00'],
      ['clamped hour, 12h', '09:00', fromNine, 'Hour', false, false, '08:00', '9', '09:00'],
      ['clamped hour, 24h', '09:00', fromNine, 'Hour', true, false, '08:00', '09', '09:00'],
      [
        'clamped minute, 12h',
        '09:00',
        () => '09:00',
        'Minute',
        false,
        false,
        '09:59',
        '00',
        '09:00',
      ],
      [
        'clamped minute, 24h',
        '09:00',
        () => '09:00',
        'Minute',
        true,
        false,
        '09:59',
        '00',
        '09:00',
      ],
    ] as const)(
      '%s: shows the value, and blur emits nothing',
      (_case, initial, accept, name, use24h, up, asked, shown, kept) => {
        const { field, emitted } = mount(initial, accept, name, use24h)
        act(() => send(field, up))
        expect(field).toHaveValue(shown)
        expect(value()).toBe(kept)
        act(() => field.blur())
        expect(field).toHaveValue(shown)
        expect(value()).toBe(kept)
        expect(emitted.mock.calls).toEqual([[asked]])
      },
    )

    it('keeps showing the value however often an ignored step repeats', () => {
      const { field, emitted } = mount('11:30', ignore, 'Hour')
      for (let i = 0; i < 3; i++) act(() => send(field, true))
      expect(field).toHaveValue('11')
      expect(emitted.mock.calls).toEqual([['12:30'], ['12:30'], ['12:30']])
    })

    it('shows an accepted step at once and blur does not undo it', () => {
      const { field, emitted } = mount('11:30', (next) => next, 'Hour')
      act(() => send(field, true))
      expect(field).toHaveValue('12')
      act(() => field.blur())
      expect(value()).toBe('12:30')
      expect(emitted.mock.calls).toEqual([['12:30']])
    })

    it('commits what was typed after a step', () => {
      const { field, emitted } = mount('09:00', (next) => next, 'Minute')
      act(() => send(field, true))
      fireEvent.change(field, { target: { value: '45' } })
      act(() => field.blur())
      expect(value()).toBe('09:45')
      expect(emitted.mock.calls).toEqual([['09:01'], ['09:45']])
    })
  })

  it.each([
    ['refused hour', '11:30', upToNoon, 'Hour', '13', '13:30', '11', '11:30'],
    ['clamped hour', '09:00', fromNine, 'Hour', '8', '08:00', '9', '09:00'],
    ['refused minute', '12:00', upToNoon, 'Minute', '30', '12:30', '00', '12:00'],
  ] as const)(
    'typed then %s: the field returns to the value on Enter and on blur',
    (_case, initial, accept, name, typed, asked, shown, kept) => {
      const { field, emitted } = mount(initial, accept, name)
      fireEvent.change(field, { target: { value: typed } })
      fireEvent.keyDown(field, { key: 'Enter' })
      expect(field).toHaveValue(shown)
      act(() => field.blur())
      expect(field).toHaveValue(shown)
      expect(value()).toBe(kept)
      expect(emitted.mock.calls).toEqual([[asked]])
    },
  )

  it('leaves a value the parent changed under an untouched focused field alone on blur', () => {
    const onChange = vi.fn()
    const { rerender } = render(<TimeInput value="09:00" onChange={onChange} />)
    const field = screen.getByRole('spinbutton', { name: 'Hour' })
    act(() => field.focus())
    rerender(<TimeInput value="10:00" onChange={onChange} />)
    act(() => field.blur())
    expect(field).toHaveValue('10')
    expect(onChange).not.toHaveBeenCalled()
  })
})
