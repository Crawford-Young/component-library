import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { FeedbackCapture } from './capture'
import { getFeedbackCapture } from './capture'
import { FeedbackWidget, type FeedbackWidgetProps } from './feedback-widget'
import { FEEDBACK_WIDGET_ATTR } from './screenshot'
import type { FeedbackContext, FeedbackReport } from './types'
import { stubDrawing, svgOf } from '../../../../tests/mocks/drawing'

expect.extend(toHaveNoViolations)

const { toSvg } = vi.hoisted(() => ({ toSvg: vi.fn() }))
vi.mock('html-to-image', () => ({ toSvg }))

const SHOT = 'data:image/png;base64,iVBORw0KGgo='

const CONTEXT: FeedbackContext = {
  route: '/week',
  viewport: { width: 1280, height: 720, devicePixelRatio: 1 },
  userAgent: 'TestAgent',
  buildSha: null,
  network: [
    {
      method: 'GET',
      path: '/api/a',
      status: 500,
      durationMs: 3,
      startedAt: '2026-12-06T00:00:00Z',
    },
    {
      method: 'GET',
      path: '/api/b',
      status: 200,
      durationMs: 4,
      startedAt: '2026-12-06T00:00:01Z',
    },
  ],
  console: [{ level: 'error', message: 'boom', at: '2026-12-06T00:00:02Z' }],
}

interface FakeCapture extends FeedbackCapture {
  readonly release: ReturnType<typeof vi.fn>
}

function fakeCapture(): FakeCapture {
  const release = vi.fn()
  return {
    release,
    install: vi.fn(() => release),
    isInstalled: () => true,
    snapshot: vi.fn((buildSha?: string | null) => ({ ...CONTEXT, buildSha: buildSha ?? null })),
    clear: vi.fn(),
  }
}

function deferred<T>(): {
  readonly promise: Promise<T>
  readonly resolve: (value: T) => void
  readonly reject: (error: unknown) => void
} {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function setup(props: Partial<FeedbackWidgetProps> = {}) {
  const capture = fakeCapture()
  const onSubmit = vi.fn<FeedbackWidgetProps['onSubmit']>(async () => ({
    url: 'https://github.com/o/r/issues/7',
  }))
  const captureScreenshot = vi.fn(async () => SHOT)
  const user = userEvent.setup()
  const utils = render(
    <FeedbackWidget
      onSubmit={onSubmit}
      capture={capture}
      captureScreenshot={captureScreenshot}
      {...props}
    />,
  )
  return { ...utils, user, capture, onSubmit, captureScreenshot }
}

async function openDialog(user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
  await user.click(screen.getByRole('button', { name: 'Report' }))
  return screen.findByRole('dialog', { name: 'Report a problem' })
}

beforeEach(() => {
  toSvg.mockReset()
  toSvg.mockResolvedValue(svgOf('<body></body>', 100, 50))
  stubDrawing(SHOT)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('FeedbackWidget — screenshotScope', () => {
  it.each<[FeedbackWidgetProps['screenshotScope'], () => HTMLElement]>([
    [undefined, () => document.body],
    ['viewport', () => document.body],
    ['page', () => document.body],
  ])('scope %s renders the matching root through the default capture', async (scope, root) => {
    const user = userEvent.setup()
    render(<FeedbackWidget onSubmit={vi.fn()} capture={fakeCapture()} screenshotScope={scope} />)

    await openDialog(user)

    expect(toSvg.mock.calls[0]?.[0]).toBe(root())
  })
})

describe('FeedbackWidget — trigger and capture lifecycle', () => {
  it('renders a Report button marked out of the screenshot, with the given className', () => {
    setup({ className: 'fixed bottom-4' })

    const button = screen.getByRole('button', { name: 'Report' })
    expect(button).toHaveAttribute(FEEDBACK_WIDGET_ATTR)
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    expect(button).toHaveClass('fixed', 'bottom-4')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('installs the capture on mount and releases it on unmount', () => {
    const { capture, unmount } = setup()
    expect(capture.install).toHaveBeenCalledTimes(1)

    unmount()

    expect(capture.release).toHaveBeenCalledTimes(1)
  })

  it('opens the dialog first, then fills in the screenshot when the capture resolves', async () => {
    const shot = deferred<string>()
    const captureScreenshot = vi.fn(() => shot.promise)
    const { user, capture } = setup({ captureScreenshot, buildSha: 'abc1234' })

    await user.click(screen.getByRole('button', { name: 'Report' }))

    const dialog = await screen.findByRole('dialog', { name: 'Report a problem' })
    expect(dialog).toHaveAttribute(FEEDBACK_WIDGET_ATTR)
    expect(captureScreenshot).toHaveBeenCalledTimes(1)
    expect(capture.snapshot).toHaveBeenCalledWith('abc1234')
    expect(screen.getByRole('status')).toHaveTextContent('Capturing screenshot…')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send report' })).toBeEnabled()

    await act(async () => shot.resolve(SHOT))

    expect(screen.getByRole('img', { name: 'Screenshot of the page' })).toHaveAttribute('src', SHOT)
    expect(screen.getByRole('status')).toHaveTextContent('Screenshot ready.')
    expect(
      screen.getByText('Also sends 2 network requests, 1 console line and the route /week.'),
    ).toBeInTheDocument()
  })

  it('sends without a screenshot when submitted while the capture is pending', async () => {
    const shot = deferred<string>()
    const { user, onSubmit } = setup({ captureScreenshot: vi.fn(() => shot.promise) })
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'Slow page')

    await user.click(screen.getByRole('button', { name: 'Send report' }))

    await screen.findByText('Report sent.')
    const report: FeedbackReport = onSubmit.mock.calls[0]![0]
    expect(report).not.toHaveProperty('screenshot')
    expect(report.title).toBe('Slow page')
    await act(async () => shot.resolve(SHOT))
    expect(screen.getByText('Report sent.')).toBeInTheDocument()
  })

  it('ignores a capture that settles after the dialog was closed', async () => {
    const shot = deferred<string>()
    const { user } = setup({ captureScreenshot: vi.fn(() => shot.promise) })
    await openDialog(user)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await act(async () => shot.resolve(SHOT))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Report' })).toBeEnabled()
  })

  it('does not apply a stale capture to a reopened dialog', async () => {
    const first = deferred<string>()
    const second = deferred<string>()
    const captureScreenshot = vi
      .fn<() => Promise<string>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const { user } = setup({ captureScreenshot })
    await openDialog(user)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await openDialog(user)

    await act(async () => first.resolve('data:image/png;base64,STALE'))

    expect(screen.getByRole('status')).toHaveTextContent('Capturing screenshot…')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()

    await act(async () => second.resolve(SHOT))

    expect(screen.getByRole('img', { name: 'Screenshot of the page' })).toHaveAttribute('src', SHOT)
  })

  it('keeps the dialog and its overlay out of the screenshot through the capture filter', async () => {
    const user = userEvent.setup()
    render(<FeedbackWidget onSubmit={vi.fn()} capture={fakeCapture()} />)
    const dialog = await openDialog(user)
    const overlay = dialog.previousElementSibling as HTMLElement
    const page = document.createElement('main')
    document.body.append(page)

    const options = toSvg.mock.calls[0]?.[1] as { filter: (node: Node) => boolean }

    // Radix's backdrop: a full-screen fixed layer sharing the dialog's open state.
    expect(overlay).toHaveClass('fixed', 'inset-0')
    expect(overlay).toHaveAttribute('data-state', 'open')
    expect(overlay).not.toHaveAttribute('role')
    expect(options.filter(dialog)).toBe(false)
    expect(options.filter(overlay)).toBe(false)
    expect(options.filter(screen.getByRole('button', { name: 'Report', hidden: true }))).toBe(false)
    expect(options.filter(page)).toBe(true)
    // A page element just before the trigger is not the dialog's backdrop.
    const beforeTrigger = document.createElement('div')
    screen.getByRole('button', { name: 'Report', hidden: true }).before(beforeTrigger)
    expect(options.filter(beforeTrigger)).toBe(true)
    beforeTrigger.remove()
    page.remove()
  })

  it('opens without a screenshot when capture fails', async () => {
    const { user } = setup({ captureScreenshot: vi.fn(async () => Promise.reject(new Error('x'))) })

    await openDialog(user)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('Screenshot unavailable.')).toBeInTheDocument()
  })

  it.each<[string, () => unknown, string]>([
    ['an Error', () => new TypeError('secret https://example.test/a.png'), 'TypeError'],
    ['an Event', () => new Event('error'), 'Event(error)'],
    ['anything else', () => 'https://example.test/a.png', 'unknown'],
  ])('warns by name only when capture rejects with %s', async (_label, reason, name) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { user } = setup({ captureScreenshot: vi.fn(async () => Promise.reject(reason())) })

    await openDialog(user)

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('Feedback screenshot failed:', name)
    warn.mockRestore()
  })

  it('uses html-to-image and the shared capture by default', async () => {
    const shared = getFeedbackCapture()
    shared.clear()
    const onSubmit = vi.fn<FeedbackWidgetProps['onSubmit']>(async () => undefined)
    const user = userEvent.setup()
    const { unmount } = render(<FeedbackWidget onSubmit={onSubmit} />)
    expect(shared.isInstalled()).toBe(true)
    console.warn('seen by the shared capture')

    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'Default path')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    await screen.findByText('Report sent.')
    expect(toSvg).toHaveBeenCalledTimes(1)
    const report: FeedbackReport = onSubmit.mock.calls[0]![0]
    expect(report.screenshot).toBe(SHOT)
    expect(report.context.console.map((c) => c.message)).toContain('seen by the shared capture')
    expect(report.context.buildSha).toBeNull()
    unmount()
    expect(shared.isInstalled()).toBe(false)
    shared.clear()
  })

  it('renders a custom trigger through renderTrigger with spreadable props', async () => {
    const { user } = setup({
      renderTrigger: ({ triggerProps, capturing }) => (
        <button type="button" {...triggerProps}>
          {capturing ? 'Wait' : 'Bug?'}
        </button>
      ),
    })

    const trigger = screen.getByRole('button', { name: 'Bug?' })
    expect(trigger).toHaveAttribute(FEEDBACK_WIDGET_ATTR)
    await user.click(trigger)

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('exposes open() to the trigger slot', async () => {
    setup({
      renderTrigger: ({ open }) => (
        <button type="button" onClick={open}>
          Custom
        </button>
      ),
    })

    await act(async () => screen.getByRole('button', { name: 'Custom' }).click())

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('opens on mount with defaultOpen and prefills defaultValues', async () => {
    setup({
      defaultOpen: true,
      defaultValues: { title: 'Prefilled', description: 'Body', expectedVsActual: 'E vs A' },
    })

    await screen.findByRole('dialog')
    expect(screen.getByLabelText('Title (required)')).toHaveValue('Prefilled')
    expect(screen.getByLabelText('What happened?')).toHaveValue('Body')
    expect(screen.getByLabelText('Expected vs actual (optional)')).toHaveValue('E vs A')
  })

  it('does not reopen on a later prop change once the owner closed it', async () => {
    const capture = fakeCapture()
    const captureScreenshot = vi.fn(async () => SHOT)
    const onSubmit = vi.fn<FeedbackWidgetProps['onSubmit']>(async () => undefined)
    const user = userEvent.setup()
    const { rerender } = render(
      <FeedbackWidget
        defaultOpen
        buildSha="a"
        capture={capture}
        onSubmit={onSubmit}
        captureScreenshot={captureScreenshot}
      />,
    )
    await screen.findByRole('dialog')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    rerender(
      <FeedbackWidget
        defaultOpen
        buildSha="b"
        capture={capture}
        onSubmit={onSubmit}
        captureScreenshot={captureScreenshot}
      />,
    )
    await act(async () => undefined)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(captureScreenshot).toHaveBeenCalledTimes(1)
  })

  it('ignores a second open while capturing', async () => {
    const shot = deferred<string>()
    const captureScreenshot = vi.fn(() => shot.promise)
    let open: () => void = () => undefined
    setup({
      captureScreenshot,
      renderTrigger: (ctx) => {
        open = ctx.open
        return null
      },
    })

    act(() => open())
    act(() => open())
    await act(async () => shot.resolve(SHOT))

    expect(captureScreenshot).toHaveBeenCalledTimes(1)
  })
})

describe('FeedbackWidget — form', () => {
  it('sends a trimmed report with screenshot and context, then shows the issue link', async () => {
    const { user, onSubmit } = setup({ buildSha: 'abc1234' })
    await openDialog(user)

    await user.type(screen.getByLabelText('Title (required)'), '  Week view blank  ')
    await user.type(screen.getByLabelText('What happened?'), 'Nothing rendered')
    await user.type(screen.getByLabelText('Expected vs actual (optional)'), 'Events vs empty')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Week view blank',
      description: 'Nothing rendered',
      expectedVsActual: 'Events vs empty',
      screenshot: SHOT,
      context: { ...CONTEXT, buildSha: 'abc1234' },
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Report sent.')
    const link = screen.getByRole('link', { name: 'View issue' })
    expect(link).toHaveAttribute('href', 'https://github.com/o/r/issues/7')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
  })

  it('omits empty optional fields and a removed screenshot', async () => {
    const onSubmit = vi.fn(async () => undefined)
    const { user } = setup({ onSubmit })
    await openDialog(user)

    await user.click(screen.getByRole('button', { name: 'Remove screenshot' }))
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('No screenshot will be sent.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Title (required)'), 'Only a title')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Only a title',
      description: '',
      context: CONTEXT,
    })
    await screen.findByText('Report sent.')
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('requires a title', async () => {
    const { user, onSubmit } = setup()
    await openDialog(user)

    await user.type(screen.getByLabelText('Title (required)'), '   ')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(onSubmit).not.toHaveBeenCalled()
    const title = screen.getByLabelText('Title (required)')
    expect(title).toHaveAttribute('aria-invalid', 'true')
    expect(title).toHaveAccessibleDescription('Add a title.')
    expect(title).toHaveFocus()

    await user.type(title, 'Fixed')
    expect(title).not.toHaveAttribute('aria-invalid')
  })

  it('disables the form while sending', async () => {
    const pending = deferred<void>()
    const { user } = setup({ onSubmit: vi.fn(() => pending.promise) })
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'T')

    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled()
    expect(screen.getByLabelText('Title (required)')).toBeDisabled()
    await act(async () => pending.resolve())
    expect(await screen.findByText('Report sent.')).toBeInTheDocument()
  })

  it('shows the error and keeps the draft so the owner can retry', async () => {
    const onSubmit = vi
      .fn<FeedbackWidgetProps['onSubmit']>()
      .mockRejectedValueOnce(new Error('GitHub said 502'))
      .mockRejectedValueOnce('nope')
      .mockResolvedValueOnce(undefined)
    const { user } = setup({ onSubmit })
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'Retry me')

    await user.click(screen.getByRole('button', { name: 'Send report' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't send the report: GitHub said 502",
    )
    expect(screen.getByLabelText('Title (required)')).toHaveValue('Retry me')

    await user.click(screen.getByRole('button', { name: 'Send report' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't send the report: Something went wrong.",
    )

    await user.click(screen.getByRole('button', { name: 'Send report' }))
    expect(await screen.findByText('Report sent.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('cancel keeps the draft, returns focus to the trigger and recaptures on reopen', async () => {
    const { user, captureScreenshot } = setup()
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'Draft')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Report' })).toHaveFocus()
    await openDialog(user)
    expect(screen.getByLabelText('Title (required)')).toHaveValue('Draft')
    expect(captureScreenshot).toHaveBeenCalledTimes(2)
  })

  it('marks the title as required, like the optional field is marked optional', async () => {
    const { user } = setup()
    await openDialog(user)

    const title = screen.getByLabelText('Title (required)')
    expect(title).toBeRequired()
    expect(title).toHaveAttribute('aria-required', 'true')
  })

  it('cannot be closed while sending: Cancel is disabled and Escape is ignored', async () => {
    const pending = deferred<{ url: string }>()
    const onSubmit = vi.fn(() => pending.promise)
    const { user } = setup({ onSubmit })
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'Slow one')
    await user.click(screen.getByRole('button', { name: 'Send report' }))

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await act(async () => pending.resolve({ url: 'https://github.com/o/r/issues/1' }))
    expect(await screen.findByText('Report sent.')).toBeInTheDocument()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('can be cancelled again once a send has failed', async () => {
    const pending = deferred<void>()
    const { user } = setup({ onSubmit: vi.fn(() => pending.promise) })
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'Slow one')
    await user.click(screen.getByRole('button', { name: 'Send report' }))
    await act(async () => pending.reject(new Error('late failure')))
    await screen.findByRole('alert')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('Escape closes the dialog', async () => {
    const { user } = setup()
    await openDialog(user)

    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('after success, Close resets the form for the next report', async () => {
    const { user } = setup()
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'Sent one')
    await user.click(screen.getByRole('button', { name: 'Send report' }))
    await screen.findByText('Report sent.')

    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await openDialog(user)

    expect(screen.getByLabelText('Title (required)')).toHaveValue('')
    expect(screen.queryByText('Report sent.')).not.toBeInTheDocument()
  })

  it('has no axe violations with the form open', async () => {
    const { user } = setup()
    await openDialog(user)

    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
  })

  it('has no axe violations in the error state', async () => {
    const { user } = setup({ onSubmit: vi.fn(async () => Promise.reject(new Error('x'))) })
    await openDialog(user)
    await user.type(screen.getByLabelText('Title (required)'), 'T')
    await user.click(screen.getByRole('button', { name: 'Send report' }))
    await screen.findByRole('alert')

    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
  })
})
