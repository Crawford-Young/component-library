// @vitest-environment node
import { generateKeyPairSync } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { FeedbackError } from './errors'
import { normalizePrivateKey } from './private-key'

// Generated per run: a committed private key would trip secret scanners.
const { privateKey: pem } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})
const trimmedPem = pem.trim()

describe('normalizePrivateKey', () => {
  it('returns a raw PEM unchanged apart from surrounding whitespace', () => {
    expect(normalizePrivateKey(`\n${pem}\n`)).toBe(trimmedPem)
  })

  it('turns literal \\n sequences (single-line env values) into newlines', () => {
    expect(normalizePrivateKey(trimmedPem.replace(/\n/g, '\\n'))).toBe(trimmedPem)
  })

  it('normalizes CRLF line endings', () => {
    expect(normalizePrivateKey(trimmedPem.replace(/\n/g, '\r\n'))).toBe(trimmedPem)
  })

  it('decodes base64 of the PEM', () => {
    expect(normalizePrivateKey(Buffer.from(pem).toString('base64'))).toBe(trimmedPem)
  })

  it.each([`"`, `'`])('strips surrounding %s quotes', (quote) => {
    expect(normalizePrivateKey(`${quote}${trimmedPem.replace(/\n/g, '\\n')}${quote}`)).toBe(
      trimmedPem,
    )
    expect(normalizePrivateKey(`${quote}${Buffer.from(pem).toString('base64')}${quote}`)).toBe(
      trimmedPem,
    )
  })

  it.each(['', '   ', 'not a key', Buffer.from('hello world').toString('base64')])(
    'rejects %j with a config error that never echoes the value',
    (value) => {
      let caught: unknown
      try {
        normalizePrivateKey(value)
      } catch (error) {
        caught = error
      }
      expect(caught).toBeInstanceOf(FeedbackError)
      const error = caught as FeedbackError
      expect(error.status).toBe(500)
      expect(error.code).toBe('config_error')
      expect(error.message).toMatch(/FEEDBACK_GITHUB_APP_PRIVATE_KEY/)
      if (value.trim()) expect(error.message).not.toContain(value)
    },
  )
})
