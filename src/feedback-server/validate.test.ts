// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { FeedbackReport } from '../components/ui/feedback-widget/types'
import { FeedbackError } from './errors'
import { parseFeedbackReport } from './validate'

const PNG = 'data:image/png;base64,iVBORw0KGgo='

function validReport(): FeedbackReport {
  return {
    title: 'Save button does nothing',
    description: 'Clicked save, nothing happened.',
    expectedVsActual: 'Expected a toast; got nothing.',
    screenshot: PNG,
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
          durationMs: 120,
          startedAt: '2026-12-06T12:00:00.000Z',
          errorBody: 'boom',
        },
        {
          method: 'GET',
          path: '/api/me',
          status: null,
          durationMs: 5,
          startedAt: '2026-12-06T12:00:01.000Z',
        },
      ],
      console: [{ level: 'error', message: 'Uncaught TypeError', at: '2026-12-06T12:00:00.000Z' }],
    },
  }
}

function errorOf(raw: unknown): FeedbackError {
  try {
    parseFeedbackReport(raw)
  } catch (error) {
    if (error instanceof FeedbackError) return error
    throw error
  }
  throw new Error('expected parseFeedbackReport to throw')
}

describe('parseFeedbackReport', () => {
  it('accepts a full report and returns it', () => {
    expect(parseFeedbackReport(validReport())).toEqual(validReport())
  })

  it('accepts a report without the optional fields', () => {
    const { expectedVsActual: _e, screenshot: _s, ...rest } = validReport()
    const report = { ...rest, context: { ...rest.context, buildSha: null } }
    expect(parseFeedbackReport(report)).toEqual(report)
  })

  it('drops unknown keys at every level', () => {
    const base = validReport()
    const raw = {
      ...base,
      extra: 1,
      context: {
        ...base.context,
        extra: 2,
        viewport: { ...base.context.viewport, extra: 3 },
        network: [{ ...base.context.network[0], extra: 4 }],
        console: [{ ...base.context.console[0], extra: 5 }],
      },
    }
    const parsed = parseFeedbackReport(raw)
    expect(parsed).not.toHaveProperty('extra')
    expect(parsed.context).not.toHaveProperty('extra')
    expect(parsed.context.viewport).not.toHaveProperty('extra')
    expect(parsed.context.network[0]).not.toHaveProperty('extra')
    expect(parsed.context.console[0]).not.toHaveProperty('extra')
  })

  it('trims the title', () => {
    expect(parseFeedbackReport({ ...validReport(), title: '  Hi  ' }).title).toBe('Hi')
  })

  const base = validReport()
  const cases: [string, unknown, RegExp][] = [
    ['a non-object body', 'nope', /^report: expected an object/],
    ['a null body', null, /^report: expected an object/],
    ['an array body', [], /^report: expected an object/],
    ['a missing title', { ...base, title: undefined }, /^title: expected a string/],
    ['a blank title', { ...base, title: '   ' }, /^title: required/],
    ['a title over 256 chars', { ...base, title: 'x'.repeat(257) }, /^title: at most 256/],
    ['a numeric description', { ...base, description: 3 }, /^description: expected a string/],
    [
      'a description over 20,000 chars',
      { ...base, description: 'x'.repeat(20_001) },
      /^description: at most 20000/,
    ],
    [
      'a non-string expectedVsActual',
      { ...base, expectedVsActual: false },
      /^expectedVsActual: expected a string/,
    ],
    [
      'a non-PNG screenshot',
      { ...base, screenshot: 'data:image/jpeg;base64,AAAA' },
      /^screenshot: expected a PNG data URL/,
    ],
    [
      'a screenshot with non-base64 payload',
      { ...base, screenshot: 'data:image/png;base64,<script>' },
      /^screenshot: expected a PNG data URL/,
    ],
    [
      'an oversized screenshot',
      { ...base, screenshot: `data:image/png;base64,${'A'.repeat(8_000_000)}` },
      /^screenshot: at most/,
    ],
    ['a missing context', { ...base, context: undefined }, /^context: expected an object/],
    [
      'a bad viewport',
      { ...base, context: { ...base.context, viewport: { width: 'wide' } } },
      /^context\.viewport\.width: expected a finite number/,
    ],
    [
      'an infinite viewport size',
      {
        ...base,
        context: { ...base.context, viewport: { ...base.context.viewport, height: Infinity } },
      },
      /^context\.viewport\.height: expected a finite number/,
    ],
    [
      'a numeric buildSha',
      { ...base, context: { ...base.context, buildSha: 7 } },
      /^context\.buildSha: expected a string or null/,
    ],
    [
      'a non-array network',
      { ...base, context: { ...base.context, network: {} } },
      /^context\.network: expected an array/,
    ],
    [
      'more than 200 network entries',
      {
        ...base,
        context: { ...base.context, network: Array(201).fill(base.context.network[1]) },
      },
      /^context\.network: at most 200/,
    ],
    [
      'a non-object network entry',
      { ...base, context: { ...base.context, network: [7] } },
      /^context\.network\[0\]: expected an object/,
    ],
    [
      'a bad network status',
      {
        ...base,
        context: { ...base.context, network: [{ ...base.context.network[0], status: '500' }] },
      },
      /^context\.network\[0\]\.status: expected a finite number or null/,
    ],
    [
      'an over-long network path',
      {
        ...base,
        context: {
          ...base.context,
          network: [{ ...base.context.network[0], path: 'x'.repeat(8_001) }],
        },
      },
      /^context\.network\[0\]\.path: at most 8000/,
    ],
    [
      'a bad console level',
      {
        ...base,
        context: { ...base.context, console: [{ ...base.context.console[0], level: 'info' }] },
      },
      /^context\.console\[0\]\.level: expected "error" or "warn"/,
    ],
  ]

  it.each(cases)('rejects %s with a 400', (_label, raw, message) => {
    const error = errorOf(raw)
    expect(error.status).toBe(400)
    expect(error.code).toBe('invalid_request')
    expect(error.message).toMatch(message)
  })
})
