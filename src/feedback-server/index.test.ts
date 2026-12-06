// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import * as server from './index'

describe('@crawfordyoung/ui/feedback-server', () => {
  it('exports the server API', () => {
    expect(Object.keys(server).sort()).toEqual([
      'FeedbackError',
      'createFeedbackHandler',
      'feedbackConfigFromEnv',
      'feedbackErrorResponse',
      'isAdminEmail',
      'normalizePrivateKey',
      'parseAdminEmails',
      'parseFeedbackReport',
    ])
  })

  it('never value-imports React or component code (type-only wire types are fine)', () => {
    const dir = __dirname
    const sources = readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    expect(sources.length).toBeGreaterThan(0)
    for (const file of sources) {
      const text = readFileSync(join(dir, file), 'utf8')
      const imports = [...text.matchAll(/^import\s+(type\s+)?[^'"]*from\s+'([^']+)'/gm)]
      for (const [, typeOnly, specifier] of imports) {
        expect(specifier, `${file} imports ${specifier}`).not.toMatch(/^react|^@radix-ui|^lucide/)
        if (specifier.startsWith('../')) {
          expect(typeOnly, `${file} value-imports ${specifier}`).toBeTruthy()
        }
      }
    }
  })
})
