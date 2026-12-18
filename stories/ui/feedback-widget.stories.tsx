import * as React from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import {
  FeedbackWidget,
  type FeedbackCapture,
  type FeedbackContext,
  type FeedbackReport,
} from '@/components/ui/feedback-widget'

const meta: Meta<typeof FeedbackWidget> = {
  title: 'Feedback/FeedbackWidget',
  component: FeedbackWidget,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Owner-only "Report" button. A click snapshots the capture buffers (last 50 fetch/XHR calls and ' +
          'console errors/warnings, redacted) and opens the form at once; the screenshot of the visible viewport ' +
          '(`html-to-image`, a lazy chunk loaded on first use; `screenshotScope="page"` takes the whole page) ' +
          'renders after, with the form open, and fills in when ready. `onSubmit` receives a ' +
          '`FeedbackReport` for the app to post to its own admin-gated route, which files the issue ' +
          'with `@crawfordyoung/ui/feedback-server`. No AI anywhere in the path.',
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof FeedbackWidget>

const SAMPLE_CONTEXT: FeedbackContext = {
  route: '/week/2026-12-06?token=[redacted]',
  viewport: { width: 1280, height: 720, devicePixelRatio: 2 },
  userAgent: 'Storybook',
  buildSha: 'abc1234',
  network: [
    {
      method: 'GET',
      path: '/api/events?week=2026-12-06',
      status: 500,
      durationMs: 184,
      startedAt: '2026-12-06T12:00:00.000Z',
      errorBody: '{"error":"internal"}',
    },
    {
      method: 'POST',
      path: '/api/events',
      status: 201,
      durationMs: 96,
      startedAt: '2026-12-06T12:00:01.000Z',
    },
  ],
  console: [{ level: 'error', message: 'Week grid failed to render', at: '2026-12-06T12:00:02Z' }],
}

// Fixed buffers so the stories render the same summary every time.
const sampleCapture: FeedbackCapture = {
  install: () => () => undefined,
  isInstalled: () => true,
  snapshot: (buildSha) => ({ ...SAMPLE_CONTEXT, buildSha: buildSha ?? null }),
  clear: () => undefined,
}

const PREVIEW_WIDTH = 640
const PREVIEW_HEIGHT = 360

function token(name: string): string {
  return `rgb(${getComputedStyle(document.documentElement).getPropertyValue(name).trim()})`
}

/** A stand-in page screenshot drawn from the theme tokens. */
async function sampleScreenshot(): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = PREVIEW_WIDTH
  canvas.height = PREVIEW_HEIGHT
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = token('--surface')
    ctx.fillRect(0, 0, PREVIEW_WIDTH, PREVIEW_HEIGHT)
    ctx.fillStyle = token('--border')
    ctx.fillRect(0, 0, PREVIEW_WIDTH, 48)
    ctx.fillStyle = token('--accent')
    for (const [x, y, h] of [
      [40, 80, 60],
      [200, 120, 90],
      [360, 96, 40],
    ] as const) {
      ctx.fillRect(x, y, 120, h)
    }
  }
  return canvas.toDataURL('image/png')
}

const ISSUE_DELAY_MS = 600

async function fakeFile(report: FeedbackReport): Promise<{ url: string }> {
  await new Promise((resolve) => setTimeout(resolve, ISSUE_DELAY_MS))
  return { url: `https://github.com/Crawford-Young/feedback/issues/${report.title.length}` }
}

export const Default: Story = {
  args: { onSubmit: fakeFile, buildSha: 'abc1234' },
  parameters: {
    docs: {
      description: {
        story: 'Real capture: click Report to render this page with `html-to-image`.',
      },
    },
  },
}

export const WithScreenshot: Story = {
  args: {
    onSubmit: fakeFile,
    buildSha: 'abc1234',
    capture: sampleCapture,
    captureScreenshot: sampleScreenshot,
    defaultOpen: true,
  },
}

async function rejectReport(): Promise<never> {
  throw new Error('GitHub returned 502')
}

/** Submits the prefilled form as soon as the dialog is open, to show the error state. */
function SubmitErrorDemo(): React.JSX.Element {
  React.useEffect(() => {
    const id = setInterval(() => {
      const form = document.querySelector<HTMLFormElement>('[role="dialog"] form')
      if (form) {
        clearInterval(id)
        form.requestSubmit()
      }
    }, 50)
    return () => clearInterval(id)
  }, [])
  return (
    <FeedbackWidget
      onSubmit={rejectReport}
      buildSha="abc1234"
      capture={sampleCapture}
      captureScreenshot={sampleScreenshot}
      defaultOpen
      defaultValues={{
        title: 'Week view shows no events',
        description: 'Opened the week of Dec 6; the grid stayed empty.',
        expectedVsActual: 'Expected my three events; got an empty grid.',
      }}
    />
  )
}

export const SubmitError: Story = {
  render: () => <SubmitErrorDemo />,
}
