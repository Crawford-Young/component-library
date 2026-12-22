import * as React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CopyButton } from './copy-button'

const LINK = 'https://example.com/share/1'

function stubClipboard(writeText?: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: writeText && { writeText },
  })
}

/** Clicks the button and lets the clipboard promise settle. */
async function press(name = 'Copy'): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

const wait = (ms: number): void => act(() => void vi.advanceTimersByTime(ms))

let clipboardBefore: PropertyDescriptor | undefined

beforeEach(() => {
  clipboardBefore = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(navigator, 'clipboard')
  if (clipboardBefore) Object.defineProperty(navigator, 'clipboard', clipboardBefore)
})

describe('CopyButton', () => {
  it('copies the value, shows it, and goes back to the idle content', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    stubClipboard(writeText)
    const { container } = render(<CopyButton value={LINK} />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()

    await press()
    expect(writeText.mock.calls).toEqual([[LINK]])
    expect(screen.getByRole('status')).toHaveTextContent('Copied')
    expect(screen.getByRole('button')).toHaveTextContent('Copied')
    expect(container.querySelector('.lucide-check')).toBeInTheDocument()

    wait(1999)
    expect(screen.getByRole('status')).toHaveTextContent('Copied')
    wait(1)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(screen.getByRole('button')).toHaveTextContent(/^Copy$/)
  })

  it.each([
    ['a rejected write', () => Promise.reject(new Error('denied'))],
    ['a missing clipboard', undefined],
  ])('shows and reports a failure on %s', async (_name, writeText) => {
    stubClipboard(writeText)
    const onCopyResult = vi.fn()
    const { container } = render(<CopyButton value={LINK} onCopyResult={onCopyResult} />)
    await press()
    expect(screen.getByRole('status')).toHaveTextContent('Copy failed')
    expect(container.querySelector('.lucide-x')).toBeInTheDocument()
    expect(onCopyResult.mock.calls).toEqual([['failed']])
    wait(2000)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('reports a copy once it has happened', async () => {
    let finish: () => void = () => undefined
    stubClipboard(() => new Promise((resolve) => (finish = resolve)))
    const onCopyResult = vi.fn()
    render(<CopyButton value={LINK} onCopyResult={onCopyResult} />)
    await press()
    expect(onCopyResult).not.toHaveBeenCalled()
    await act(async () => finish())
    expect(onCopyResult.mock.calls).toEqual([['copied']])
  })

  it('keeps its accessible name while a result shows', async () => {
    stubClipboard(() => Promise.resolve())
    render(<CopyButton value={LINK}>Copy link</CopyButton>)
    const button = screen.getByRole('button', { name: 'Copy link' })
    await press('Copy link')
    expect(button).toHaveTextContent('Copied')
    expect(button).toHaveAccessibleName('Copy link')
    wait(2000)
    expect(button).toHaveAccessibleName('Copy link')
  })

  it('uses its own labels for the results', async () => {
    stubClipboard(() => Promise.resolve())
    render(<CopyButton value={LINK} copiedLabel="Kopiert" failedLabel="Fehlgeschlagen" />)
    await press()
    expect(screen.getByRole('status')).toHaveTextContent('Kopiert')
    stubClipboard()
    await press()
    expect(screen.getByRole('status')).toHaveTextContent('Fehlgeschlagen')
  })

  it('a second copy is announced again and restarts the timer', async () => {
    stubClipboard(() => Promise.resolve())
    render(<CopyButton value={LINK} />)
    await press()
    const first = screen.getByRole('status').firstElementChild
    wait(1500)
    await press()
    // A new node: a live region stays silent when the same text is written over itself.
    expect(screen.getByRole('status').firstElementChild).not.toBe(first)
    wait(1500)
    expect(screen.getByRole('status')).toHaveTextContent('Copied')
    wait(500)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('size="icon" keeps text out of sight and still has a name', async () => {
    stubClipboard(() => Promise.resolve())
    const { container } = render(<CopyButton value={LINK} size="icon" />)
    const button = screen.getByRole('button', { name: 'Copy' })
    expect(screen.getByText('Copy')).toHaveClass('sr-only')
    await press()
    expect(container.querySelector('.lucide-check')).toBeInTheDocument()
    expect(button).not.toHaveTextContent('Copied')
    expect(screen.getByRole('status')).toHaveTextContent('Copied')
  })

  it("calls the button's own onClick first and does not copy if it prevents the click", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    stubClipboard(writeText)
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault())
    render(<CopyButton value={LINK} onClick={onClick} />)
    await press()
    expect(onClick).toHaveBeenCalledOnce()
    expect(writeText).not.toHaveBeenCalled()
  })

  it('passes Button props through, forwards its ref, and is no submit button', () => {
    const ref = React.createRef<HTMLButtonElement>()
    render(
      <CopyButton
        ref={ref}
        value={LINK}
        variant="outline"
        size="sm"
        className="custom"
        aria-label="Copy the share link"
        disabled
      />,
    )
    const button = screen.getByRole('button', { name: 'Copy the share link' })
    expect(ref.current).toBe(button)
    expect(button).toHaveClass('custom', 'border', 'h-8')
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('type', 'button')
    expect(button).not.toHaveAttribute('value')
  })

  it('clears its timer on unmount', async () => {
    stubClipboard(() => Promise.resolve())
    const { unmount } = render(<CopyButton value={LINK} />)
    await press()
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
