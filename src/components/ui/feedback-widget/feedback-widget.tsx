'use client'

import * as React from 'react'
import { Bug } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

import { getFeedbackCapture, type FeedbackCapture } from './capture'
import { captureFeedbackScreenshot, type FeedbackScreenshotScope } from './screenshot'
import type { FeedbackContext, FeedbackReport } from './types'

// ─── Types ────────────────────────────────────────────────────────────────────

/** What the app's `onSubmit` may resolve with; `url` links the filed issue. */
export interface FeedbackSubmitResult {
  readonly url?: string
}

/** The owner-typed fields, as `defaultValues` takes them. */
export interface FeedbackDraft {
  readonly title: string
  readonly description: string
  readonly expectedVsActual: string
}

/** Props to spread on a custom trigger: click handler, busy state, screenshot exclusion. */
export interface FeedbackTriggerProps {
  readonly onClick: () => void
  readonly disabled: boolean
  readonly 'aria-busy': boolean
  readonly 'aria-haspopup': 'dialog'
  readonly 'data-feedback-widget': ''
}

/** Ctx handed to `renderTrigger` — versioned API per Extension conventions. */
export interface FeedbackWidgetTriggerContext {
  /** Opens the form with the context snapshot, then captures the screenshot into it. */
  readonly open: () => void
  /** True while the screenshot is being rendered (the form is already open). */
  readonly capturing: boolean
  readonly triggerProps: FeedbackTriggerProps
}

export interface FeedbackWidgetProps {
  /**
   * Posts the report to the app's own (admin-gated) route. Reject to show an error. Must
   * settle: the dialog can't be closed while a report is sending, so apply your own timeout
   * (e.g. `fetch(url, { signal: AbortSignal.timeout(30_000) })`) rather than letting it hang.
   */
  readonly onSubmit: (report: FeedbackReport) => Promise<FeedbackSubmitResult | void>
  /** Build or commit identifier attached to the report. */
  readonly buildSha?: string
  /** Classes for the default trigger button (e.g. `fixed bottom-4 right-4`). */
  readonly className?: string
  /** Replaces the default "Report" button. */
  readonly renderTrigger?: (ctx: FeedbackWidgetTriggerContext) => React.ReactNode
  /** Buffers to read. Default: the shared capture `installFeedbackCapture` starts. */
  readonly capture?: FeedbackCapture
  /** Screenshot source. Default: `html-to-image` on the visible viewport, loaded on first use. */
  readonly captureScreenshot?: () => Promise<string>
  /**
   * What the default screenshot covers: the visible `viewport` (default) or the whole `page`.
   * Ignored when `captureScreenshot` is given.
   */
  readonly screenshotScope?: FeedbackScreenshotScope
  /** Capture and open the form on mount. */
  readonly defaultOpen?: boolean
  readonly defaultValues?: Partial<FeedbackDraft>
}

type Status =
  | { readonly kind: 'idle' }
  | { readonly kind: 'sending' }
  | { readonly kind: 'sent'; readonly url?: string }
  | { readonly kind: 'error'; readonly message: string }

interface Session {
  readonly context: FeedbackContext
  readonly screenshot?: string
  readonly screenshotNote: 'pending' | 'unavailable' | 'removed'
}

const IDLE: Status = { kind: 'idle' }
/** Why a capture failed, by name only: a message or URL could carry page data. */
function describeFailure(error: unknown): string {
  if (error instanceof Event) return `Event(${error.type})`
  if (error instanceof Error) return error.name
  return 'unknown'
}

const SCREENSHOT_ALT = 'Screenshot of the page'
const GENERIC_ERROR = 'Something went wrong.'

const emptyDraft = (defaults: Partial<FeedbackDraft> | undefined): FeedbackDraft => ({
  title: defaults?.title ?? '',
  description: defaults?.description ?? '',
  expectedVsActual: defaults?.expectedVsActual ?? '',
})

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`

interface OpenGuard {
  /** Claims the capture slot, remembers the focused element and returns this capture's id; null
      while the dialog is already open or opening. */
  readonly begin: () => number | null
  /** Whether a capture that settles under `id` still belongs to the open dialog. */
  readonly isCurrent: (id: number) => boolean
  /** Frees the slot and makes any capture still in flight stale (the dialog closed). */
  readonly end: () => void
  readonly restoreFocus: () => void
}

/** Open-dialog flag, capture id and the element to return focus to. The refs live inside this
    hook so the stable handlers it returns can reach `renderTrigger` without reading refs during
    render. The id is bumped on every open and close: a capture under an older id is stale. */
function useOpenGuard(): OpenGuard {
  const busy = React.useRef(false)
  const captureId = React.useRef(0)
  const returnFocus = React.useRef<HTMLElement | null>(null)
  const begin = React.useCallback((): number | null => {
    if (busy.current) return null
    busy.current = true
    returnFocus.current = document.activeElement as HTMLElement | null
    captureId.current += 1
    return captureId.current
  }, [])
  const isCurrent = React.useCallback((id: number): boolean => id === captureId.current, [])
  const end = React.useCallback((): void => {
    busy.current = false
    captureId.current += 1
  }, [])
  const restoreFocus = React.useCallback((): void => {
    returnFocus.current?.focus()
  }, [])
  return React.useMemo(
    () => ({ begin, isCurrent, end, restoreFocus }),
    [begin, isCurrent, end, restoreFocus],
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export function FeedbackWidget({
  onSubmit,
  buildSha,
  className,
  renderTrigger,
  capture: captureProp,
  captureScreenshot: captureScreenshotProp,
  screenshotScope,
  defaultOpen = false,
  defaultValues,
}: FeedbackWidgetProps): React.JSX.Element {
  const capture = captureProp ?? getFeedbackCapture()
  const captureScreenshot = React.useCallback(
    (): Promise<string> =>
      captureScreenshotProp
        ? captureScreenshotProp()
        : captureFeedbackScreenshot(undefined, { scope: screenshotScope }),
    [captureScreenshotProp, screenshotScope],
  )
  const [isOpen, setIsOpen] = React.useState(false)
  const [capturing, setCapturing] = React.useState(false)
  const [session, setSession] = React.useState<Session | null>(null)
  const [draft, setDraft] = React.useState<FeedbackDraft>(() => emptyDraft(defaultValues))
  const [titleError, setTitleError] = React.useState(false)
  const [status, setStatus] = React.useState<Status>(IDLE)
  const guard = useOpenGuard()
  const titleRef = React.useRef<HTMLInputElement>(null)
  const ids = React.useId()
  const titleId = `${ids}-title`
  const titleErrorId = `${ids}-title-error`
  const descriptionId = `${ids}-description`
  const expectedId = `${ids}-expected`

  React.useEffect(() => capture.install(), [capture])

  const open = React.useCallback((): void => {
    const captureId = guard.begin()
    if (captureId === null) return
    // Context is read at click time, so the report shows the state the owner was looking at.
    const context = capture.snapshot(buildSha ?? null)
    setCapturing(true)
    setSession({ context, screenshotNote: 'pending' })
    setIsOpen(true)
    void captureScreenshot()
      .then(
        (shot): string | undefined => shot,
        (error: unknown): undefined => {
          console.warn('Feedback screenshot failed:', describeFailure(error))
        },
      )
      .then((screenshot) => {
        if (!guard.isCurrent(captureId)) return
        setSession({ context, screenshot, screenshotNote: 'unavailable' })
        setCapturing(false)
      })
  }, [capture, buildSha, captureScreenshot, guard])

  const openOnMount = React.useRef(defaultOpen)
  React.useEffect(() => {
    if (openOnMount.current) {
      openOnMount.current = false
      open()
    }
  }, [open])

  // Radix only ever asks to close here: the widget opens through `open`, not a DialogTrigger.
  // A send in flight can't be abandoned: reopening would show the draft with Send enabled and
  // file the same report twice.
  function close(): void {
    if (status.kind === 'sending') return
    guard.end()
    setCapturing(false)
    setIsOpen(false)
    if (status.kind === 'sent') setDraft(emptyDraft(undefined))
    setStatus(IDLE)
  }

  function update(field: keyof FeedbackDraft) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
      setDraft((prev) => ({ ...prev, [field]: event.target.value }))
      if (field === 'title') setTitleError(false)
    }
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
    current: Session,
  ): Promise<void> {
    event.preventDefault()
    const title = draft.title.trim()
    if (title === '') {
      setTitleError(true)
      titleRef.current?.focus()
      return
    }
    const expectedVsActual = draft.expectedVsActual.trim()
    const report: FeedbackReport = {
      title,
      description: draft.description.trim(),
      ...(expectedVsActual === '' ? {} : { expectedVsActual }),
      ...(current.screenshot === undefined ? {} : { screenshot: current.screenshot }),
      context: current.context,
    }
    setStatus({ kind: 'sending' })
    try {
      const result = await onSubmit(report)
      setStatus({ kind: 'sent', url: result?.url })
    } catch (error) {
      setStatus({
        kind: 'error',
        message: error instanceof Error ? error.message : GENERIC_ERROR,
      })
    }
  }

  const triggerProps: FeedbackTriggerProps = {
    onClick: open,
    disabled: capturing,
    'aria-busy': capturing,
    'aria-haspopup': 'dialog',
    'data-feedback-widget': '',
  }

  const sending = status.kind === 'sending'

  return (
    <>
      {renderTrigger ? (
        renderTrigger({ open, capturing, triggerProps })
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn('gap-2', className)}
          {...triggerProps}
        >
          <Bug aria-hidden="true" className="size-4" />
          {capturing ? 'Capturing…' : 'Report'}
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={close}>
        {session && (
          <DialogContent
            data-feedback-widget=""
            className="max-h-[90vh] overflow-y-auto"
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              guard.restoreFocus()
            }}
          >
            <DialogHeader>
              <DialogTitle>Report a problem</DialogTitle>
              <DialogDescription>
                Files a GitHub issue with a screenshot, recent network requests and console
                messages. Credentials are redacted.
              </DialogDescription>
            </DialogHeader>

            {status.kind === 'sent' ? (
              <>
                <div role="status" className="flex flex-col gap-1 text-sm text-foreground">
                  <p>Report sent.</p>
                  {status.url && (
                    <a
                      href={status.url}
                      target="_blank"
                      rel="noreferrer"
                      className="self-start text-accent-text underline underline-offset-4"
                    >
                      View issue
                    </a>
                  )}
                </div>
                <DialogFooter>
                  <Button type="button" onClick={close}>
                    Close
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <form
                noValidate
                onSubmit={(event) => handleSubmit(event, session)}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={titleId}>Title (required)</Label>
                  <Input
                    ref={titleRef}
                    id={titleId}
                    value={draft.title}
                    onChange={update('title')}
                    disabled={sending}
                    required
                    aria-required="true"
                    aria-invalid={titleError || undefined}
                    aria-describedby={titleError ? titleErrorId : undefined}
                  />
                  {titleError && (
                    <p id={titleErrorId} className="text-sm text-destructive-text">
                      Add a title.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={descriptionId}>What happened?</Label>
                  <Textarea
                    id={descriptionId}
                    value={draft.description}
                    onChange={update('description')}
                    disabled={sending}
                    rows={4}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={expectedId}>Expected vs actual (optional)</Label>
                  <Textarea
                    id={expectedId}
                    value={draft.expectedVsActual}
                    onChange={update('expectedVsActual')}
                    disabled={sending}
                    rows={2}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium text-foreground">Screenshot</p>
                  {session.screenshot ? (
                    <>
                      <img
                        src={session.screenshot}
                        alt={SCREENSHOT_ALT}
                        className="max-h-48 w-full rounded-md border border-border bg-background object-contain"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="self-start"
                        onClick={() =>
                          setSession({ context: session.context, screenshotNote: 'removed' })
                        }
                        disabled={sending}
                      >
                        Remove screenshot
                      </Button>
                    </>
                  ) : null}
                  <p
                    role="status"
                    className={session.screenshot ? 'sr-only' : 'text-sm text-muted-foreground'}
                  >
                    {session.screenshot
                      ? 'Screenshot ready.'
                      : session.screenshotNote === 'pending'
                        ? 'Capturing screenshot…'
                        : session.screenshotNote === 'removed'
                          ? 'No screenshot will be sent.'
                          : 'Screenshot unavailable.'}
                  </p>
                </div>

                <p className="text-xs text-muted-foreground">
                  Also sends {plural(session.context.network.length, 'network request')},{' '}
                  {plural(session.context.console.length, 'console line')} and the route{' '}
                  {session.context.route}.
                </p>

                {status.kind === 'error' && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      Couldn&apos;t send the report: {status.message}
                    </AlertDescription>
                  </Alert>
                )}

                <DialogFooter>
                  <Button type="button" variant="outline" onClick={close} disabled={sending}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={sending}>
                    {sending ? 'Sending…' : 'Send report'}
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}

FeedbackWidget.displayName = 'FeedbackWidget'
