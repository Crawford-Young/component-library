import { describe, expect, it } from 'vitest'
import { EMOJI_TITLE_CLAIM_EM, TITLE_CLAIM_EM } from './title-claim'
import { TITLE_FIT } from './calendar-event-chip'

/* #374: TITLE_FIT's Tailwind class literals must stay static, so they are pinned to the shared claim. */

/** The trigger's reach sits this many em under the claim (a 0.002em epsilon). */
const REACH_EPSILON_EM = 0.002

describe('title claim constants', () => {
  it.each([
    ['letter', TITLE_CLAIM_EM],
    ['emoji', EMOJI_TITLE_CLAIM_EM],
  ] as const)('%s TITLE_FIT classes embed the shared claim', (kind, claim) => {
    const fit = TITLE_FIT[kind]
    for (const key of ['textless', 'lockHide', 'reserveDrop'] as const) {
      expect(fit[key]).toContain(`${claim}em`)
      expect(fit[key].split(`${claim}em`).join('')).not.toMatch(/\d\.\d+em/)
    }
    const reach = (claim - REACH_EPSILON_EM).toFixed(3)
    expect(fit.reach).toContain(`${reach}em`)
  })
})
