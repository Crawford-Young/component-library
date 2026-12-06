// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { FeedbackError, feedbackErrorResponse } from './errors'

describe('FeedbackError', () => {
  it('carries status, code and message', () => {
    const error = new FeedbackError(429, 'rate_limited', 'Too many reports')
    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('FeedbackError')
    expect(error.status).toBe(429)
    expect(error.code).toBe('rate_limited')
    expect(error.message).toBe('Too many reports')
  })
})

describe('feedbackErrorResponse', () => {
  it('answers a 404 with an empty body, so the route looks absent', async () => {
    const response = feedbackErrorResponse(new FeedbackError(404, 'not_found', 'Not an admin'))
    expect(response.status).toBe(404)
    expect(await response.text()).toBe('')
  })

  it.each([
    [429, 'rate_limited', 'Too many reports'],
    [400, 'invalid_request', 'title: required'],
    [502, 'github_error', 'GitHub issue request failed (500)'],
  ])('answers %i as JSON with code and message', async (status, code, message) => {
    const response = feedbackErrorResponse(new FeedbackError(status, code, message))
    expect(response.status).toBe(status)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({ error: code, message })
  })

  it('answers any other FeedbackError status as a 500 without its message', async () => {
    const response = feedbackErrorResponse(
      new FeedbackError(500, 'config_error', 'Missing env: FEEDBACK_REPO'),
    )
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'internal_error' })
  })

  it('answers an unknown error as a 500 without leaking it', async () => {
    const response = feedbackErrorResponse(new Error('secret detail'))
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain('secret detail')
  })
})
