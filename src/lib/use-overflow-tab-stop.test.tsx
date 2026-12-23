import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useOverflowTabStop } from './use-overflow-tab-stop'

const CLIENT_HEIGHT = 100
let scrollHeight = CLIENT_HEIGHT

function Box({ shown = true }: { readonly shown?: boolean }): React.ReactElement | null {
  const { ref, tabIndex } = useOverflowTabStop()
  const sized = (el: HTMLDivElement | null): void => {
    if (el !== null) {
      Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => CLIENT_HEIGHT })
      Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => scrollHeight })
    }
  }
  return shown ? (
    <div ref={sized}>
      <div
        data-testid="box"
        tabIndex={tabIndex}
        ref={(el) => {
          sized(el)
          ref(el)
        }}
      />
    </div>
  ) : null
}

describe('useOverflowTabStop', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    scrollHeight = CLIENT_HEIGHT
  })

  it('is no tab stop while the content fits', () => {
    render(<Box />)
    expect(screen.getByTestId('box').tabIndex).toBe(-1)
  })

  it('is a tab stop while the content overflows, and stops being one when it fits again', () => {
    scrollHeight = CLIENT_HEIGHT * 2
    const { rerender } = render(<Box />)
    expect(screen.getByTestId('box').tabIndex).toBe(0)
    scrollHeight = CLIENT_HEIGHT
    rerender(<Box />)
    expect(screen.getByTestId('box').tabIndex).toBe(-1)
  })

  it('measures again when the box is resized, and stops observing on unmount', () => {
    let resized = (): void => undefined
    const observe = vi.fn()
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback
        }
        observe = observe
        disconnect = disconnect
      },
    )
    const { rerender } = render(<Box />)
    expect(observe).toHaveBeenCalledWith(screen.getByTestId('box'))
    scrollHeight = CLIENT_HEIGHT * 2
    act(() => resized())
    expect(screen.getByTestId('box').tabIndex).toBe(0)
    disconnect.mockClear()
    rerender(<Box shown={false} />)
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('still measures on render where ResizeObserver does not exist', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    scrollHeight = CLIENT_HEIGHT * 2
    render(<Box />)
    expect(screen.getByTestId('box').tabIndex).toBe(0)
  })
})
