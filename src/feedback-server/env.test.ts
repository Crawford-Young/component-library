// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FeedbackError } from './errors'
import { feedbackConfigFromEnv, isAdminEmail, parseAdminEmails } from './env'

const ENV = {
  FEEDBACK_GITHUB_APP_ID: ' 12345 ',
  FEEDBACK_GITHUB_APP_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----',
  FEEDBACK_GITHUB_INSTALLATION_ID: '777',
  FEEDBACK_REPO: 'acme/feedback',
  FEEDBACK_ADMIN_EMAILS: 'Owner@Example.com, second@example.com,',
}

describe('parseAdminEmails', () => {
  it('splits a comma list, trims, lower-cases and drops empty entries', () => {
    expect(parseAdminEmails(' A@x.com ,, b@Y.com ,')).toEqual(['a@x.com', 'b@y.com'])
  })

  it('normalizes an array the same way', () => {
    expect(parseAdminEmails([' A@x.com', '', '  '])).toEqual(['a@x.com'])
  })

  it('returns no admins for undefined or an empty string', () => {
    expect(parseAdminEmails(undefined)).toEqual([])
    expect(parseAdminEmails(' , ')).toEqual([])
  })
})

describe('isAdminEmail', () => {
  it('matches case-insensitively against a comma string with spaces and a trailing comma', () => {
    expect(isAdminEmail('owner@example.com', 'Owner@Example.com, second@example.com,')).toBe(true)
    expect(isAdminEmail('SECOND@example.com', 'Owner@Example.com, second@example.com,')).toBe(true)
  })

  it('matches against a list and trims the candidate', () => {
    expect(isAdminEmail('  Owner@Example.com ', ['owner@example.com'])).toBe(true)
  })

  it('rejects a non-listed email', () => {
    expect(isAdminEmail('intruder@example.com', 'owner@example.com')).toBe(false)
  })

  it('never lets an empty entry match an empty or missing email', () => {
    expect(isAdminEmail('', 'owner@example.com,,')).toBe(false)
    expect(isAdminEmail('  ', ' , ')).toBe(false)
    expect(isAdminEmail(null, 'owner@example.com')).toBe(false)
    expect(isAdminEmail(undefined, 'owner@example.com')).toBe(false)
  })

  it('rejects everyone when the list is missing', () => {
    expect(isAdminEmail('owner@example.com', undefined)).toBe(false)
  })
})

describe('feedbackConfigFromEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reads the five FEEDBACK_ variables', () => {
    expect(feedbackConfigFromEnv(ENV)).toEqual({
      appId: '12345',
      privateKey: ENV.FEEDBACK_GITHUB_APP_PRIVATE_KEY,
      installationId: '777',
      repo: 'acme/feedback',
      adminEmails: ['owner@example.com', 'second@example.com'],
    })
  })

  it('reads process.env when passed it', () => {
    for (const [name, value] of Object.entries(ENV)) vi.stubEnv(name, value)
    expect(feedbackConfigFromEnv(process.env).repo).toBe('acme/feedback')
  })

  it('names every missing or blank variable in one config error, without values', () => {
    let caught: unknown
    try {
      feedbackConfigFromEnv({
        FEEDBACK_GITHUB_APP_ID: '12345',
        FEEDBACK_REPO: '  ',
        FEEDBACK_ADMIN_EMAILS: ' , ',
      })
    } catch (error) {
      caught = error
    }
    expect(caught).toBeInstanceOf(FeedbackError)
    expect(caught).toMatchObject({ status: 500, code: 'config_error' })
    expect((caught as Error).message).toBe(
      'Missing feedback env: FEEDBACK_GITHUB_APP_PRIVATE_KEY, FEEDBACK_GITHUB_INSTALLATION_ID, ' +
        'FEEDBACK_REPO, FEEDBACK_ADMIN_EMAILS',
    )
  })
})
