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
    // Radix keeps closing content mounted while its animation name changes; happy-dom has none.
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
