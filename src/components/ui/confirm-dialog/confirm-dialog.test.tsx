import * as React from 'react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog, type ConfirmDialogProps } from './confirm-dialog'

interface Deferred {
  readonly promise: Promise<void>
  readonly resolve: () => void
  readonly reject: () => void
}

function defer(): Deferred {
  let resolve: () => void = () => undefined
  let reject: () => void = () => undefined
  const promise = new Promise<void>((yes, no) => {
    resolve = yes
    reject = () => no(new Error('refused'))
  })
  return { promise, resolve, reject }
}

function Confirm(props: Partial<ConfirmDialogProps>): React.JSX.Element {
  return (
    <ConfirmDialog
      title="Delete goal?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={() => undefined}
      {...props}
    />
  )
}

/** A controlled dialog that starts open, with a button outside it that opens it. */
function Controlled({ onOpenChange, ...props }: Partial<ConfirmDialogProps>): React.JSX.Element {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <button onClick={() => setOpen(false)}>Close from outside</button>
      <Confirm
        {...props}
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          onOpenChange?.(next)
        }}
      />
    </>
  )
}

const dialog = (): HTMLElement => screen.getByRole('alertdialog')
const button = (name: string): HTMLElement => screen.getByRole('button', { name })
/** A button behind the open dialog, which hides it from the accessibility tree. */
const behind = (name: string): HTMLElement => screen.getByRole('button', { name, hidden: true })
const expectClosed = (): Promise<void> =>
  waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())

/** Radix keeps closing content mounted while its animation name changes; happy-dom has none. */
function keepClosingContentMounted(): void {
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (el, pseudo) =>
      new Proxy(real(el, pseudo), {
        get: (style, key) => {
          if (key === 'animationName') return `${el.getAttribute('data-state')}-animation`
          const value: unknown = Reflect.get(style, key, style)
          return typeof value === 'function' ? value.bind(style) : value
        },
      }),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ConfirmDialog', () => {
  it('names and describes the dialog from ReactNode content, blocks included', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <Confirm
        open
        title={
          <>
            Delete goal <em>Run 5k</em>
          </>
        }
        description={
          <ul>
            <li>12 check-ins go with it.</li>
          </ul>
        }
      />,
    )
    expect(dialog()).toHaveAccessibleName('Delete goal Run 5k')
    expect(dialog()).toHaveAccessibleDescription('12 check-ins go with it.')
    // React reports a block nested in a paragraph.
    expect(error).not.toHaveBeenCalled()
  })

  it('opens from its trigger, starts on Cancel, and cancels without confirming', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <Confirm
        trigger={<button>Delete goal</button>}
        onConfirm={onConfirm}
        onOpenChange={onOpenChange}
      />,
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    await user.click(button('Delete goal'))
    expect(button('Cancel')).toHaveFocus()
    await user.click(button('Cancel'))
    await expectClosed()
    expect(onOpenChange.mock.calls).toEqual([[true], [false]])
    expect(onConfirm).not.toHaveBeenCalled()
    await waitFor(() => expect(button('Delete goal')).toHaveFocus())
  })

  it('a synchronous onConfirm runs once and closes at once', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(<Controlled onConfirm={onConfirm} onOpenChange={onOpenChange} />)
    await user.click(button('Open'))
    await user.click(button('Delete'))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onOpenChange.mock.calls).toEqual([[false]])
    await expectClosed()
  })

  it('ignores the second press of a double click, which lands while it fades out', async () => {
    keepClosingContentMounted()
    const onConfirm = vi.fn()
    render(<Controlled onConfirm={onConfirm} />)
    act(() => button('Open').click())
    const confirm = button('Delete')
    act(() => confirm.click())
    expect(confirm).toBeInTheDocument()
    expect(confirm.closest('[role="alertdialog"]')).toHaveAttribute('data-state', 'closed')
    act(() => confirm.click())
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it('while onConfirm is pending it cannot be confirmed again, cancelled or escaped', async () => {
    const user = userEvent.setup()
    const work = defer()
    const onConfirm = vi.fn(() => work.promise)
    const onOpenChange = vi.fn()
    render(
      <Controlled onConfirm={onConfirm} onOpenChange={onOpenChange} pendingLabel="Deleting…" />,
    )
    await user.click(button('Open'))
    await user.click(button('Delete'))

    const confirm = button('Deleting…')
    expect(confirm).toHaveAttribute('aria-disabled', 'true')
    expect(confirm).toHaveAttribute('aria-busy', 'true')
    // `disabled` would drop the focus the press left here.
    expect(confirm).toHaveFocus()
    expect(button('Cancel')).toHaveAttribute('aria-disabled', 'true')
    await user.keyboard('{Enter}{Escape}')
    act(() => {
      confirm.click()
      button('Cancel').click()
    })
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(dialog()).toBeInTheDocument()

    await act(async () => work.resolve())
    expect(onOpenChange.mock.calls).toEqual([[false]])
    await expectClosed()
  })

  it('shows "Working…" while pending by default', async () => {
    const user = userEvent.setup()
    render(<Confirm trigger={<button>Go</button>} onConfirm={() => defer().promise} />)
    await user.click(button('Go'))
    await user.click(button('Delete'))
    expect(button('Working…')).toBeInTheDocument()
  })

  it('a rejected onConfirm keeps it open and ready for another try', async () => {
    const user = userEvent.setup()
    const work = defer()
    const onConfirm = vi.fn<() => Promise<void>>().mockReturnValueOnce(work.promise)
    onConfirm.mockResolvedValue(undefined)
    render(<Confirm trigger={<button>Go</button>} onConfirm={onConfirm} />)
    await user.click(button('Go'))
    await user.click(button('Delete'))
    await act(async () => work.reject())
    expect(dialog()).toHaveAttribute('data-state', 'open')
    expect(button('Delete')).not.toHaveAttribute('aria-disabled')
    expect(button('Delete')).not.toHaveAttribute('aria-busy')
    await user.click(button('Delete'))
    expect(onConfirm).toHaveBeenCalledTimes(2)
    await expectClosed()
  })

  it.each(['resolve', 'reject'] as const)(
    'work left over from an earlier opening does not touch the next one (%s)',
    async (settle) => {
      const user = userEvent.setup({ pointerEventsCheck: 0 })
      const first = defer()
      const second = defer()
      const onConfirm = vi.fn<() => Promise<void>>()
      onConfirm.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
      render(<Controlled onConfirm={onConfirm} />)
      await user.click(button('Open'))
      await user.click(button('Delete'))
      act(() => behind('Close from outside').click())
      await expectClosed()
      await user.click(button('Open'))
      await user.click(button('Delete'))
      expect(onConfirm).toHaveBeenCalledTimes(2)

      await act(async () => first[settle]())
      expect(dialog()).toHaveAttribute('data-state', 'open')
      expect(button('Working…')).toBeInTheDocument()
      await act(async () => second.resolve())
      await expectClosed()
    },
  )

  /** A parent that shows the next item in the same dialog, so `open` never turns false between two. */
  function Queue({
    onConfirm,
    items = ['a', 'b'],
  }: Pick<ConfirmDialogProps, 'onConfirm'> & {
    readonly items?: readonly string[]
  }): React.JSX.Element {
    const [queue, setQueue] = React.useState(items)
    return (
      <Confirm
        title={`Delete ${queue[0]}?`}
        open={queue.length > 0}
        onOpenChange={() => setQueue((rest) => rest.slice(1))}
        onConfirm={onConfirm}
      />
    )
  }

  it('is ready for the next question when the parent keeps it open after async work', async () => {
    const user = userEvent.setup()
    const work = [defer(), defer()] as const
    const onConfirm = vi.fn<() => Promise<void>>()
    onConfirm.mockReturnValueOnce(work[0].promise).mockReturnValueOnce(work[1].promise)
    render(<Queue onConfirm={onConfirm} />)
    await user.click(button('Delete'))
    expect(button('Working…')).toBeInTheDocument()
    await act(async () => work[0].resolve())
    expect(dialog()).toHaveAccessibleName('Delete b?')
    expect(button('Delete')).not.toHaveAttribute('aria-disabled')
    expect(button('Cancel')).not.toHaveAttribute('aria-disabled')

    await user.click(button('Delete'))
    expect(onConfirm).toHaveBeenCalledTimes(2)
    await act(async () => work[1].resolve())
    await expectClosed()
  })

  it('answers one question per double click when the parent asks the next one in place', async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<Queue onConfirm={onConfirm} />)
    await user.dblClick(button('Delete'))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(dialog()).toHaveAccessibleName('Delete b?')

    await user.click(button('Delete'))
    expect(onConfirm).toHaveBeenCalledTimes(2)
    await expectClosed()
  })

  it.each(['Delete', 'Cancel'])('answers one question per held Enter on %s', async (name) => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()
    render(<Queue onConfirm={onConfirm} />)
    act(() => button(name).focus())
    await user.keyboard('{Enter>4/}')
    expect(onConfirm).toHaveBeenCalledTimes(name === 'Delete' ? 1 : 0)
    expect(dialog()).toHaveAccessibleName('Delete b?')
    await user.keyboard('{Escape}')
    await expectClosed()
  })

  it('opens once while Enter is held on the trigger', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Confirm trigger={<button>Ask</button>} onOpenChange={onOpenChange} />)
    const trigger = button('Ask')
    act(() => trigger.focus())
    await user.keyboard('{Enter>4/}')
    expect(onOpenChange.mock.calls).toEqual([[true]])
    expect(dialog()).toBeInTheDocument()
  })

  it('can be escaped when the parent keeps it open after async work', async () => {
    const user = userEvent.setup()
    const work = defer()
    render(<Queue onConfirm={() => work.promise} />)
    await user.click(button('Delete'))
    await act(async () => work.resolve())
    expect(dialog()).toHaveAccessibleName('Delete b?')
    await user.keyboard('{Escape}')
    await expectClosed()
  })

  it('is usable again when nothing answers its request to close', async () => {
    const user = userEvent.setup()
    const work = defer()
    const onConfirm = vi.fn(() => work.promise)
    render(<Confirm open onConfirm={onConfirm} />)
    await user.click(button('Delete'))
    await act(async () => work.resolve())
    await user.click(button('Delete'))
    expect(onConfirm).toHaveBeenCalledTimes(2)
  })

  it.each(['resolve', 'reject'] as const)(
    'work that settles while a React Activity hides it does not leave it stuck (%s)',
    async (settle) => {
      const user = userEvent.setup()
      const work = defer()
      const onOpenChange = vi.fn()
      const App = ({ mode }: { readonly mode: 'visible' | 'hidden' }): React.JSX.Element => (
        <React.Activity mode={mode}>
          <Controlled onConfirm={() => work.promise} onOpenChange={onOpenChange} />
        </React.Activity>
      )
      const { rerender } = render(<App mode="visible" />)
      await user.click(button('Open'))
      await user.click(button('Delete'))
      rerender(<App mode="hidden" />)
      await act(async () => work[settle]())
      rerender(<App mode="visible" />)
      if (settle === 'resolve') {
        await expectClosed()
        expect(onOpenChange.mock.calls).toEqual([[false]])
      } else {
        expect(onOpenChange).not.toHaveBeenCalled()
        await user.click(button('Cancel'))
        await expectClosed()
      }
    },
  )

  it('work that settles after it unmounts asks nothing of the parent', async () => {
    const user = userEvent.setup()
    const work = defer()
    const onOpenChange = vi.fn()
    const { unmount } = render(
      <Confirm open onConfirm={() => work.promise} onOpenChange={onOpenChange} />,
    )
    await user.click(button('Delete'))
    unmount()
    await act(async () => work.resolve())
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('keeps the pending label while it fades out, and only then', async () => {
    keepClosingContentMounted()
    const work = [defer(), defer()] as const
    const onConfirm = vi.fn<() => Promise<void>>()
    onConfirm.mockReturnValueOnce(work[0].promise).mockReturnValueOnce(work[1].promise)
    render(<Controlled onConfirm={onConfirm} />)
    const closing = (): HTMLElement => screen.getByRole('alertdialog', { hidden: true })

    act(() => button('Open').click())
    act(() => button('Delete').click())
    await act(async () => work[0].resolve())
    expect(closing()).toHaveAttribute('data-state', 'closed')
    expect(closing()).toHaveTextContent('Working…')

    // Cancelled after a failed try: it was not working when it closed.
    act(() => behind('Open').click())
    expect(closing()).not.toHaveTextContent('Working…')
    act(() => behind('Delete').click())
    await act(async () => work[1].reject())
    act(() => behind('Cancel').click())
    expect(closing()).toHaveAttribute('data-state', 'closed')
    expect(closing()).not.toHaveTextContent('Working…')
  })

  it.each(['resolve', 'reject'] as const)(
    'waits for a promise that is not a native Promise (%s)',
    async (settle) => {
      const user = userEvent.setup()
      const work = defer()
      // What a promise library or another realm hands back: only `then` can be relied on.
      const thenable: PromiseLike<void> = {
        then: (...callbacks) => work.promise.then(...callbacks),
      }
      render(
        <Confirm trigger={<button>Go</button>} onConfirm={() => thenable as Promise<unknown>} />,
      )
      await user.click(button('Go'))
      await user.click(button('Delete'))
      expect(button('Working…')).toBeInTheDocument()
      await act(async () => work[settle]())
      if (settle === 'resolve') await expectClosed()
      else expect(button('Delete')).not.toHaveAttribute('aria-disabled')
    },
  )

  it('an onConfirm that throws leaves it open and usable, and the error is reported', async () => {
    const reported: unknown[] = []
    const report = (event: ErrorEvent): void => {
      event.preventDefault()
      reported.push(event.error)
    }
    window.addEventListener('error', report)
    const user = userEvent.setup()
    const error = new Error('refused')
    const onConfirm = vi.fn<() => void>().mockImplementationOnce(() => {
      throw error
    })
    render(<Confirm trigger={<button>Go</button>} onConfirm={onConfirm} />)
    await user.click(button('Go'))
    await user.click(button('Delete'))
    window.removeEventListener('error', report)
    expect(reported).toEqual([error])
    expect(dialog()).toHaveAttribute('data-state', 'open')
    expect(button('Delete')).not.toHaveAttribute('aria-disabled')
    await user.click(button('Delete'))
    expect(onConfirm).toHaveBeenCalledTimes(2)
    await expectClosed()
  })

  it('returns focus to whatever opened it when it has no trigger', async () => {
    const user = userEvent.setup()
    render(<Controlled />)
    await user.click(button('Open'))
    expect(button('Cancel')).toHaveFocus()
    await user.keyboard('{Escape}')
    await expectClosed()
    await waitFor(() => expect(button('Open')).toHaveFocus())
  })

  it.each([
    [undefined, 'bg-primary', 'bg-destructive'],
    ['default', 'bg-primary', 'bg-destructive'],
    ['destructive', 'bg-destructive', 'bg-primary'],
  ] as const)('tone %s styles the confirm button', (tone, has, lacks) => {
    render(<Confirm open tone={tone} />)
    expect(button('Delete')).toHaveClass(has)
    expect(button('Delete')).not.toHaveClass(lacks)
  })

  it('takes its own cancel label and content className', () => {
    render(<Confirm open cancelLabel="Keep it" className="custom" />)
    expect(button('Keep it')).toBeInTheDocument()
    expect(dialog()).toHaveClass('custom')
  })
})
