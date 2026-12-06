// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type {
  FeedbackConsoleEntry,
  FeedbackNetworkEntry,
  FeedbackReport,
} from '../components/ui/feedback-widget/types'
import { ISSUE_BODY_MAX, buildIssueBody, codeFence, escapeMarkdown } from './issue-body'

const SHOT_URL = 'https://github.com/acme/feedback/blob/feedback-assets/feedback/a.png?raw=true'

function report(overrides: Partial<FeedbackReport> = {}): FeedbackReport {
  return {
    title: 'Save fails',
    description: 'Clicked save.',
    context: {
      route: '/settings?tab=profile',
      viewport: { width: 1280, height: 800, devicePixelRatio: 2 },
      userAgent: 'Mozilla/5.0',
      buildSha: 'abc1234',
      network: [
        {
          method: 'POST',
          path: '/api/save',
          status: 500,
          durationMs: 120.4,
          startedAt: '2026-12-06T12:00:00.000Z',
          errorBody: '{"error":"boom"}',
        },
        {
          method: 'GET',
          path: '/api/me',
          status: null,
          durationMs: 5,
          startedAt: '2026-12-06T12:00:01.000Z',
        },
      ],
      console: [
        {
          level: 'error',
          message: 'Uncaught TypeError: x is undefined',
          at: '2026-12-06T12:00:02Z',
        },
        { level: 'warn', message: 'Deprecated API', at: '2026-12-06T12:00:03Z' },
      ],
    },
    ...overrides,
  }
}

describe('escapeMarkdown', () => {
  it('entity-escapes HTML so user text cannot inject tags', () => {
    expect(escapeMarkdown('<img src=x onerror=alert(1)> & co')).toBe(
      '&lt;img src=x onerror=alert\\(1\\)&gt; &amp; co',
    )
  })

  it('neutralizes @mentions so filing never pings anyone', () => {
    expect(escapeMarkdown('ping @octocat and @org/team')).toBe(
      'ping &#64;octocat and &#64;org/team',
    )
  })

  it('backslash-escapes markdown syntax', () => {
    expect(escapeMarkdown('**b** _i_ `c` [l](u) # h | t ~s~ !x + - . {} \\')).toBe(
      '\\*\\*b\\*\\* \\_i\\_ \\`c\\` \\[l\\]\\(u\\) \\# h \\| t \\~s\\~ \\!x \\+ \\- \\. \\{\\} \\\\',
    )
  })

  it('keeps plain text and newlines', () => {
    expect(escapeMarkdown('line one\nline two')).toBe('line one\nline two')
  })
})

describe('codeFence', () => {
  it('wraps text in a three-backtick fence', () => {
    expect(codeFence('plain')).toBe('```\nplain\n```')
  })

  it('uses a fence longer than any backtick run inside, so the text cannot close it', () => {
    expect(codeFence('a ``` b')).toBe('````\na ``` b\n````')
    expect(codeFence('`````')).toBe('``````\n`````\n``````')
  })
})

describe('buildIssueBody', () => {
  it('renders description, expected vs actual, screenshot, env, network and console', () => {
    const body = buildIssueBody(report({ expectedVsActual: 'A toast' }), {
      screenshotUrl: SHOT_URL,
    })
    expect(body).toContain('## Description\n\nClicked save\\.')
    expect(body).toContain('## Expected vs actual\n\nA toast')
    expect(body).toContain(`## Screenshot\n\n![Screenshot](${SHOT_URL})`)
    expect(body).toContain('- **Route:** /settings?tab=profile')
    expect(body).toContain('- **Viewport:** 1280×800 @2x')
    expect(body).toContain('- **User agent:** Mozilla/5\\.0')
    expect(body).toContain('- **Build:** abc1234')
    expect(body).toContain('<summary>Network (2 requests)</summary>')
    expect(body).toContain('| POST | /api/save | 500 | 120 ms | 2026\\-12\\-06T12:00:00\\.000Z |')
    expect(body).toContain('| GET | /api/me | failed | 5 ms |')
    expect(body).toContain('POST /api/save → 500\n\n```\n{"error":"boom"}\n```')
    expect(body).toContain('<summary>Console (2 entries)</summary>')
    expect(body).toContain(
      '```\n[2026-12-06T12:00:02Z] error: Uncaught TypeError: x is undefined\n' +
        '[2026-12-06T12:00:03Z] warn: Deprecated API\n```',
    )
  })

  it('omits optional sections and says when nothing was captured', () => {
    const base = report()
    const body = buildIssueBody(
      report({ context: { ...base.context, buildSha: null, network: [], console: [] } }),
      {},
    )
    expect(body).not.toContain('## Expected vs actual')
    expect(body).not.toContain('## Screenshot')
    expect(body).toContain('- **Build:** unknown')
    expect(body).toContain('_No network requests captured._')
    expect(body).toContain('_No console errors or warnings captured._')
    expect(body).not.toContain('<details>')
  })

  it('notes a screenshot that could not be uploaded', () => {
    const body = buildIssueBody(report(), { screenshotNote: 'Screenshot upload failed (403).' })
    expect(body).toContain('## Screenshot\n\n_Screenshot upload failed \\(403\\)\\._')
  })

  it('escapes user text in every field, including table cells', () => {
    const base = report()
    const body = buildIssueBody(
      report({
        description: '@octocat <b>hi</b>',
        context: {
          ...base.context,
          route: '/u/@me',
          network: [{ ...base.context.network[1], path: '/a|b\nc' }],
        },
      }),
      {},
    )
    expect(body).toContain('&#64;octocat &lt;b&gt;hi&lt;/b&gt;')
    expect(body).toContain('/u/&#64;me')
    expect(body).toContain('| /a\\|b c |')
    expect(body).not.toMatch(/@octocat|@me/)
  })

  it('turns a lone carriage return in a table cell into a space', () => {
    const base = report()
    const body = buildIssueBody(
      report({
        context: {
          ...base.context,
          network: [{ ...base.context.network[1], path: '/a\rb\r\nc' }],
        },
      }),
      {},
    )
    expect(body).toContain('| /a b c |')
  })

  it('fences captured text with a fence it cannot close', () => {
    const base = report()
    const body = buildIssueBody(
      report({
        context: {
          ...base.context,
          console: [{ level: 'error', message: '```\n@evil', at: 't' }],
        },
      }),
      {},
    )
    expect(body).toContain('````\n[t] error: ```\n@evil\n````')
  })

  it('clips long text without leaving a dangling escape backslash', () => {
    const body = buildIssueBody(report({ description: `a${'\\'.repeat(20_000)}` }), {})
    const clipped = /## Description\n\na(\\*)… \[truncated\]/.exec(body)
    expect(clipped).not.toBeNull()
    expect((clipped?.[1].length ?? 1) % 2).toBe(0)
  })

  it('stays under GitHub’s 65,536-character limit with every field at its maximum', () => {
    const big = 'x@<'.repeat(2_700)
    const network: FeedbackNetworkEntry[] = Array.from({ length: 200 }, (_, i) => ({
      method: 'POST',
      path: `/api/${i}/${big}`,
      status: 500,
      durationMs: 1,
      startedAt: '2026-12-06T12:00:00Z',
      errorBody: big,
    }))
    const consoleEntries: FeedbackConsoleEntry[] = Array.from({ length: 200 }, (_, i) => ({
      level: 'error',
      message: `${i} ${big}`,
      at: 't',
    }))
    const body = buildIssueBody(
      {
        title: 't',
        description: '@'.repeat(20_000),
        expectedVsActual: '@'.repeat(20_000),
        context: {
          route: big,
          viewport: { width: 1, height: 1, devicePixelRatio: 1 },
          userAgent: big,
          buildSha: big,
          network,
          console: consoleEntries,
        },
      },
      { screenshotUrl: SHOT_URL },
    )
    expect(ISSUE_BODY_MAX).toBeLessThan(65_536)
    expect(body.length).toBeLessThanOrEqual(ISSUE_BODY_MAX)
    expect(body).toContain('## Environment')
    expect(body).toContain(SHOT_URL)
    expect(body).toContain('[truncated]')
    expect(body).toMatch(/earlier requests omitted/)
    expect(body).toMatch(/earlier entries omitted/)
    expect(body.match(/<details>/g)?.length).toBe(body.match(/<\/details>/g)?.length)
    // The newest entries survive; the oldest are dropped.
    expect(body).toContain('[t] error: 199 ')
    expect(body).not.toContain('[t] error: 0 ')
    // A clipped escape never leaves half an entity or a dangling backslash.
    expect(body).not.toMatch(/&#?\d*(?![\d;])\s*…/)
  })
})
