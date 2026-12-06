import type {
  FeedbackConsoleEntry,
  FeedbackNetworkEntry,
  FeedbackReport,
} from '../components/ui/feedback-widget/types'

/** GitHub rejects issue bodies of 65,536 characters or more; keep a margin. */
export const ISSUE_BODY_MAX = 65_000
// Per-field caps on escaped text, so no single field can starve the captured context.
const TEXT_CLIP = 16_000
const ENV_CLIP = 1_000
const CELL_CLIP = 500
const CAPTURED_CLIP = 2_000
const MIN_FENCE = 3
const TRUNCATED = '… [truncated]'
const MARKDOWN_CHARS = /[\\`*_{}[\]()#+\-.!|~]/g
const PARTIAL_ENTITY = /&#?\w*$/

/**
 * Makes untrusted text inert in GitHub markdown: markdown syntax is backslash-escaped, `& < >`
 * become entities (no HTML injection) and `@` becomes `&#64;` (no mentions).
 */
export function escapeMarkdown(text: string): string {
  return text
    .replace(MARKDOWN_CHARS, '\\$&')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/@/g, '&#64;')
}

/** Wraps raw text in a code fence longer than any backtick run it contains. */
export function codeFence(text: string): string {
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(MIN_FENCE, longestRun + 1))
  return `${fence}\n${text}\n${fence}`
}

function clipRaw(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}${TRUNCATED}` : text
}

/** Escapes, then clips without leaving half an entity or a dangling escape backslash. */
function clipEscaped(text: string, max: number): string {
  const escaped = escapeMarkdown(text)
  if (escaped.length <= max) return escaped
  let cut = escaped.slice(0, max).replace(PARTIAL_ENTITY, '')
  const trailingBackslashes = cut.length - cut.replace(/\\+$/, '').length
  if (trailingBackslashes % 2 === 1) cut = cut.slice(0, -1)
  return `${cut}${TRUNCATED}`
}

function cell(text: string): string {
  return clipEscaped(text.replace(/\r\n|[\r\n]/g, ' '), CELL_CLIP)
}

/** Drops the oldest items until `render` fits `budget` (binary search; length is monotonic). */
function fitNewest<T>(
  items: readonly T[],
  budget: number,
  render: (kept: readonly T[], omitted: number) => string,
): string {
  let low = 0
  let high = items.length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (render(items.slice(mid), mid).length <= budget) high = mid
    else low = mid + 1
  }
  return render(items.slice(low), low)
}

function details(summary: string, omittedNote: string, content: string): string {
  return `<details>\n<summary>${summary}</summary>\n\n${omittedNote}${content}\n\n</details>`
}

function omitted(count: number, noun: string): string {
  return count > 0 ? `_${count} earlier ${noun} omitted._\n\n` : ''
}

function statusLabel(entry: FeedbackNetworkEntry): string {
  return entry.status === null ? 'failed' : String(entry.status)
}

function networkSection(entries: readonly FeedbackNetworkEntry[], budget: number): string {
  if (entries.length === 0) return '_No network requests captured._'
  const total = entries.length
  return fitNewest(entries, budget, (kept, dropped) => {
    const rows = kept.map(
      (e) =>
        `| ${cell(e.method)} | ${cell(e.path)} | ${statusLabel(e)} | ` +
        `${Math.round(e.durationMs)} ms | ${cell(e.startedAt)} |`,
    )
    const errorBodies = kept.flatMap((e) =>
      e.errorBody === undefined
        ? []
        : [
            `${cell(e.method)} ${cell(e.path)} → ${statusLabel(e)}\n\n` +
              codeFence(clipRaw(e.errorBody, CAPTURED_CLIP)),
          ],
    )
    const table = [
      '| Method | Path | Status | Duration | Started |',
      '| --- | --- | --- | --- | --- |',
      ...rows,
    ].join('\n')
    return details(
      `Network (${total} requests)`,
      omitted(dropped, 'requests'),
      [table, ...errorBodies].join('\n\n'),
    )
  })
}

function consoleSection(entries: readonly FeedbackConsoleEntry[], budget: number): string {
  if (entries.length === 0) return '_No console errors or warnings captured._'
  const total = entries.length
  return fitNewest(entries, budget, (kept, dropped) => {
    const lines = kept.map((e) => `[${e.at}] ${e.level}: ${clipRaw(e.message, CAPTURED_CLIP)}`)
    return details(
      `Console (${total} entries)`,
      omitted(dropped, 'entries'),
      codeFence(lines.join('\n')),
    )
  })
}

export interface IssueBodyOptions {
  /** Inline image URL of the committed screenshot. */
  readonly screenshotUrl?: string
  /** Shown in place of the image, e.g. when the upload failed. */
  readonly screenshotNote?: string
}

/**
 * The issue body: the owner's text, screenshot, environment, then collapsible network and
 * console sections. Every user-supplied string is escaped or fenced, and the body stays under
 * `ISSUE_BODY_MAX` by clipping long fields and dropping the oldest captured entries.
 */
export function buildIssueBody(report: FeedbackReport, options: IssueBodyOptions): string {
  const { context } = report
  const { viewport } = context
  const head = [`## Description\n\n${clipEscaped(report.description, TEXT_CLIP)}`]
  if (report.expectedVsActual !== undefined) {
    head.push(`## Expected vs actual\n\n${clipEscaped(report.expectedVsActual, TEXT_CLIP)}`)
  }
  if (options.screenshotUrl !== undefined) {
    head.push(`## Screenshot\n\n![Screenshot](${options.screenshotUrl})`)
  } else if (options.screenshotNote !== undefined) {
    head.push(`## Screenshot\n\n_${escapeMarkdown(options.screenshotNote)}_`)
  }
  head.push(
    [
      '## Environment',
      '',
      `- **Route:** ${clipEscaped(context.route, ENV_CLIP)}`,
      `- **Viewport:** ${viewport.width}×${viewport.height} @${viewport.devicePixelRatio}x`,
      `- **User agent:** ${clipEscaped(context.userAgent, ENV_CLIP)}`,
      `- **Build:** ${context.buildSha === null ? 'unknown' : clipEscaped(context.buildSha, ENV_CLIP)}`,
    ].join('\n'),
  )
  const separator = '\n\n'
  const fixed = head.join(separator)
  const remaining = ISSUE_BODY_MAX - fixed.length - 2 * separator.length
  const network = networkSection(context.network, Math.floor(remaining / 2))
  const consoleText = consoleSection(context.console, remaining - network.length)
  return [fixed, network, consoleText].join(separator)
}
