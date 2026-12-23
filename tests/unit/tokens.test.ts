import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, '../../src/styles/tokens.css'), 'utf-8')
const carsickyakCss = readFileSync(
  join(__dirname, '../../src/styles/themes/carsickyak.css'),
  'utf-8',
)

function extractBlock(source: string, selector: string): string {
  const re = new RegExp(`${selector}\\s*\\{([^}]*)\\}`, 's')
  return re.exec(source)?.[1] ?? ''
}

function parseTokens(block: string): Map<string, [number, number, number]> {
  const tokens = new Map<string, [number, number, number]>()
  const re = /--([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g
  let m
  while ((m = re.exec(block)) !== null) {
    tokens.set(`--${m[1]}`, [Number(m[2]), Number(m[3]), Number(m[4])])
  }
  return tokens
}

function parseAllVarNames(block: string): Set<string> {
  const names = new Set<string>()
  const re = /--([\w-]+)\s*:/g
  let m
  while ((m = re.exec(block)) !== null) {
    names.add(`--${m[1]}`)
  }
  return names
}

const lightTokens = parseTokens(extractBlock(css, ':root'))
const darkTokens = parseTokens(extractBlock(css, '\\.dark'))
const dark = new Map([...lightTokens, ...darkTokens])

const baseVarNames = new Set([
  ...parseAllVarNames(extractBlock(css, ':root')),
  ...parseAllVarNames(extractBlock(css, '\\.dark')),
])
const cyLightBlock = extractBlock(carsickyakCss, '\\.theme-carsickyak')
const cyDarkBlock = extractBlock(carsickyakCss, '\\.theme-carsickyak\\.dark')
const cyLightOverrides = parseTokens(cyLightBlock)
const cyDarkOverrides = parseTokens(cyDarkBlock)
const cyLight = new Map([...lightTokens, ...cyLightOverrides])
const cyDark = new Map([...dark, ...cyLightOverrides, ...cyDarkOverrides])

function linearize(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
function luminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
}
function contrast(a: [number, number, number], b: [number, number, number]): number {
  const l1 = Math.max(luminance(a), luminance(b))
  const l2 = Math.min(luminance(a), luminance(b))
  return (l1 + 0.05) / (l2 + 0.05)
}
function composite(
  fg: [number, number, number],
  bg: [number, number, number],
  alpha: number,
): [number, number, number] {
  return [
    fg[0] * alpha + bg[0] * (1 - alpha),
    fg[1] * alpha + bg[1] * (1 - alpha),
    fg[2] * alpha + bg[2] * (1 - alpha),
  ]
}

// ─── Palette values ───────────────────────────────────────────────────────────

describe('tokens.css — accent ramp values', () => {
  it('--accent is emerald-500 [16, 185, 129]', () => {
    expect(lightTokens.get('--accent')).toEqual([16, 185, 129])
  })
  it('--accent-hover is emerald-400 [52, 211, 153]', () => {
    expect(lightTokens.get('--accent-hover')).toEqual([52, 211, 153])
  })
  it('--accent-subtle is emerald-100 [209, 250, 229] in light', () => {
    expect(lightTokens.get('--accent-subtle')).toEqual([209, 250, 229])
  })
  it('--accent-subtle is emerald-950 [2, 44, 34] in dark', () => {
    expect(darkTokens.get('--accent-subtle')).toEqual([2, 44, 34])
  })
  it('--accent-active is emerald-300 [110, 231, 183]', () => {
    expect(lightTokens.get('--accent-active')).toEqual([110, 231, 183])
  })
})

// ─── Token API surface ────────────────────────────────────────────────────────

describe('tokens.css — new token API exists in both modes', () => {
  const required = [
    '--accent-text',
    '--accent-hover',
    '--accent-hover-foreground',
    '--accent-subtle',
    '--accent-subtle-foreground',
    '--accent-active',
    '--accent-active-foreground',
  ]
  for (const token of required) {
    it(`light has ${token}`, () => expect(lightTokens.has(token)).toBe(true))
    it(`dark has ${token}`, () => expect(dark.has(token)).toBe(true))
  }
})

// ─── --item-hover token ───────────────────────────────────────────────────────

describe('tokens.css — --item-hover token', () => {
  it('light has --item-hover as zinc-100 [244, 244, 245]', () => {
    expect(lightTokens.get('--item-hover')).toEqual([244, 244, 245])
  })
  it('dark has --item-hover as zinc-800 [39, 39, 42]', () => {
    expect(darkTokens.get('--item-hover')).toEqual([39, 39, 42])
  })
  it('dark: foreground on item-hover meets WCAG AA', () => {
    expect(contrast(dark.get('--foreground')!, dark.get('--item-hover')!)).toBeGreaterThanOrEqual(
      4.5,
    )
  })
  it('light: foreground on item-hover meets WCAG AA', () => {
    expect(
      contrast(lightTokens.get('--foreground')!, lightTokens.get('--item-hover')!),
    ).toBeGreaterThanOrEqual(4.5)
  })
})

// ─── Hover on a --muted control (#442) ────────────────────────────────────────

/*
 * Light `--item-hover` is `--muted` itself, so a `bg-muted` control (the WeekCalendarView
 * continuation summary and sleep-zone markers) hovers to `--border` in light and keeps
 * `--item-hover` in dark. These pin the light step as a visible change with AA text on it.
 */
describe('tokens.css — light hover step for --muted controls (#442)', () => {
  for (const [name, palette] of [
    ['base', lightTokens],
    ['carsickyak', cyLight],
  ] as const) {
    it(`${name} light: --border differs from --muted, foreground AA on it`, () => {
      expect(palette.get('--border')).not.toEqual(palette.get('--muted'))
      expect(contrast(palette.get('--border')!, palette.get('--muted')!)).toBeGreaterThan(1)
      expect(
        contrast(palette.get('--foreground')!, palette.get('--border')!),
      ).toBeGreaterThanOrEqual(4.5)
    })
  }
  it('base light: --item-hover equals --muted (why the light step is --border)', () => {
    expect(lightTokens.get('--item-hover')).toEqual(lightTokens.get('--muted'))
  })
  it('base dark: the dark hover fill --item-hover differs from --muted', () => {
    expect(dark.get('--item-hover')).not.toEqual(dark.get('--muted'))
  })
})

// ─── WCAG AA (≥ 4.5:1) ───────────────────────────────────────────────────────

describe('tokens.css — WCAG AA contrast', () => {
  // #201 / #218: muted text clears AA on every surface in both themes.
  it('light --muted-foreground is at least 4.5:1 on every light surface', () => {
    for (const surface of [
      '--background',
      '--surface',
      '--surface-raised',
      '--muted',
      '--item-hover',
      '--border-subtle',
    ] as const) {
      expect(
        contrast(lightTokens.get('--muted-foreground')!, lightTokens.get(surface)!),
        surface,
      ).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('dark --muted-foreground is at least 4.5:1 on every dark surface', () => {
    for (const surface of [
      '--background',
      '--surface',
      '--surface-raised',
      '--muted',
      '--item-hover',
    ] as const) {
      expect(
        contrast(dark.get('--muted-foreground')!, dark.get(surface)!),
        surface,
      ).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('light: foreground on background', () => {
    expect(
      contrast(lightTokens.get('--foreground')!, lightTokens.get('--background')!),
    ).toBeGreaterThanOrEqual(4.5)
  })
  it('light: accent-foreground on accent', () => {
    expect(
      contrast(lightTokens.get('--accent-foreground')!, lightTokens.get('--accent')!),
    ).toBeGreaterThanOrEqual(4.5)
  })
  it('light: accent-hover-foreground on accent-hover', () => {
    expect(
      contrast(lightTokens.get('--accent-hover-foreground')!, lightTokens.get('--accent-hover')!),
    ).toBeGreaterThanOrEqual(4.5)
  })
  it('light: accent-subtle-foreground on accent-subtle', () => {
    expect(
      contrast(lightTokens.get('--accent-subtle-foreground')!, lightTokens.get('--accent-subtle')!),
    ).toBeGreaterThanOrEqual(4.5)
  })
  // #222: the week view's current-time label is text on --background. --accent measures
  // 2.5:1 on white, so light uses accent-subtle-foreground and dark keeps accent (pinned below).
  it('light: accent-subtle-foreground on background (current-time label)', () => {
    expect(
      contrast(lightTokens.get('--accent-subtle-foreground')!, lightTokens.get('--background')!),
    ).toBeGreaterThanOrEqual(4.5)
  })
  it('dark: foreground on background', () => {
    expect(contrast(dark.get('--foreground')!, dark.get('--background')!)).toBeGreaterThanOrEqual(
      4.5,
    )
  })
  it('dark: accent on background', () => {
    expect(contrast(dark.get('--accent')!, dark.get('--background')!)).toBeGreaterThanOrEqual(4.5)
  })
  it('dark: accent-hover on background', () => {
    expect(contrast(dark.get('--accent-hover')!, dark.get('--background')!)).toBeGreaterThanOrEqual(
      4.5,
    )
  })
  it('dark: accent-active on background', () => {
    expect(
      contrast(dark.get('--accent-active')!, dark.get('--background')!),
    ).toBeGreaterThanOrEqual(4.5)
  })

  // #230: --accent-text reaches AA on every surface in both themes.
  it('light --accent-text is at least 4.5:1 on background, surface, surface-raised and muted', () => {
    const accentText = lightTokens.get('--accent-text')
    expect(accentText).toBeDefined()
    for (const surface of ['--background', '--surface', '--surface-raised', '--muted'] as const) {
      expect(contrast(accentText!, lightTokens.get(surface)!), surface).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('dark --accent-text is at least 4.5:1 on background, surface, surface-raised and muted', () => {
    const accentText = dark.get('--accent-text')
    expect(accentText).toBeDefined()
    for (const surface of ['--background', '--surface', '--surface-raised', '--muted'] as const) {
      expect(contrast(accentText!, dark.get(surface)!), surface).toBeGreaterThanOrEqual(4.5)
    }
  })

  // Dark --destructive-text reaches AA on dark surfaces and composited destructive/10 tints.
  it('dark --destructive-text is at least 4.5:1 on dark surfaces and destructive/10 tints', () => {
    const text = dark.get('--destructive-text')!
    const fill = dark.get('--destructive')!
    for (const surface of ['--background', '--surface', '--surface-raised', '--muted'] as const) {
      expect(contrast(text, dark.get(surface)!), surface).toBeGreaterThanOrEqual(4.5)
    }
    for (const surface of ['--background', '--surface'] as const) {
      const tint = composite(fill, dark.get(surface)!, 0.1)
      expect(contrast(text, tint), `destructive/10 on ${surface}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  // --info-foreground on --info reaches AA in both themes.
  it('light --info-foreground on --info is at least 4.5:1', () => {
    expect(
      contrast(lightTokens.get('--info-foreground')!, lightTokens.get('--info')!),
    ).toBeGreaterThanOrEqual(4.5)
  })
  it('dark --info-foreground on --info is at least 4.5:1', () => {
    expect(contrast(dark.get('--info-foreground')!, dark.get('--info')!)).toBeGreaterThanOrEqual(
      4.5,
    )
  })

  // WCAG 1.4.11 non-text contrast (≥ 3.0:1): focus ring on light surfaces.
  it('light --ring is at least 3.0:1 on background, surface, surface-raised and muted', () => {
    const ring = lightTokens.get('--ring')!
    for (const surface of ['--background', '--surface', '--surface-raised', '--muted'] as const) {
      expect(contrast(ring, lightTokens.get(surface)!), surface).toBeGreaterThanOrEqual(3.0)
    }
  })

  // #231: composited destructive Alert tint with AlertDescription (--foreground) and title/links (--destructive-text).
  it('composited destructive Alert tint clears 4.5:1 for description and destructive-text in both themes', () => {
    for (const [label, palette] of [
      ['light', lightTokens],
      ['dark', dark],
    ] as const) {
      const fill = palette.get('--destructive')!
      const fg = palette.get('--foreground')!
      const toneText = palette.get('--destructive-text')!
      for (const surface of ['--background', '--surface'] as const) {
        const tint = composite(fill, palette.get(surface)!, 0.1)
        expect(
          contrast(fg, tint),
          `${label} foreground on destructive/10@${surface}`,
        ).toBeGreaterThanOrEqual(4.5)
        expect(
          contrast(toneText, tint),
          `${label} destructive-text on destructive/10@${surface}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

// ─── #649: Toggle on state, ChoiceCard, subtle Badge ──────────────────────────

/** The alpha of ChoiceCard's selected fill, `bg-accent-subtle/40`. */
const CHOICE_FILL_ALPHA = 0.4
/** The alpha of a subtle Badge's tint, `bg-<tone>/10`. */
const SUBTLE_TINT_ALPHA = 0.1
/**
 * Subtle Badge pairings under 4.5:1 today, with their ratios. The list is exact, so a token change
 * that moves one fails the test: remove the entry, and correct the Badge row in README.md.
 */
const SUBTLE_BADGE_KNOWN_GAPS = {
  light: {},
  dark: {},
  'carsickyak light': {
    'success on surface-raised': 4.485,
    'warning on surface-raised': 4.495,
    'destructive on surface-raised': 4.478,
    'info on surface-raised': 3.664,
  },
  'carsickyak dark': {
    'info on surface-raised': 3.943,
  },
} as const satisfies Record<string, Readonly<Record<string, number>>>

describe.each([
  ['light', lightTokens],
  ['dark', dark],
  ['carsickyak light', cyLight],
  ['carsickyak dark', cyDark],
] as const)('accent and feedback fills — %s', (mode, palette) => {
  const token = (name: string): [number, number, number] => palette.get(name)!

  it('accent-text is AA on accent-subtle (Toggle on state)', () => {
    expect(contrast(token('--accent-text'), token('--accent-subtle'))).toBeGreaterThanOrEqual(4.5)
  })

  it('foreground and accent-text are AA on accent-subtle/40 over every surface (ChoiceCard)', () => {
    for (const surface of ['--background', '--surface', '--surface-raised'] as const) {
      const fill = composite(token('--accent-subtle'), token(surface), CHOICE_FILL_ALPHA)
      for (const text of ['--foreground', '--accent-text'] as const) {
        expect(contrast(token(text), fill), `${mode} ${text} on ${surface}`).toBeGreaterThanOrEqual(
          4.5,
        )
      }
    }
  })

  it('*-text tokens are AA on their own /10 tint over every surface (subtle Badge)', () => {
    const gaps: Record<string, number> = {}
    for (const tone of ['success', 'warning', 'destructive', 'info'] as const) {
      for (const surface of ['background', 'surface', 'surface-raised'] as const) {
        const tint = composite(token(`--${tone}`), token(`--${surface}`), SUBTLE_TINT_ALPHA)
        const ratio = contrast(token(`--${tone}-text`), tint)
        if (ratio < 4.5) gaps[`${tone} on ${surface}`] = Number(ratio.toFixed(3))
      }
    }
    expect(gaps).toEqual(SUBTLE_BADGE_KNOWN_GAPS[mode])
  })
})

// ─── CarsickYak theme (#224) ──────────────────────────────────────────────────

describe('themes/carsickyak.css — specificity and WCAG contrast', () => {
  // carsickyak.css:10-11: base .dark ties .theme-carsickyak on specificity, so every
  // semantic var overridden in .theme-carsickyak must also be declared in .theme-carsickyak.dark.
  it('.theme-carsickyak.dark redeclares every base token declared in .theme-carsickyak', () => {
    const cyLightVarNames = parseAllVarNames(cyLightBlock)
    const cyDarkVarNames = parseAllVarNames(cyDarkBlock)
    const missing = [...cyLightVarNames].filter(
      (name) => baseVarNames.has(name) && !cyDarkVarNames.has(name),
    )
    expect(missing).toEqual([])
  })

  for (const [mode, palette] of [
    ['light', cyLight],
    ['dark', cyDark],
  ] as const) {
    it(`${mode}: --muted-foreground is at least 4.5:1 on every surface`, () => {
      const mutedFg = palette.get('--muted-foreground')!
      for (const surface of [
        '--background',
        '--surface',
        '--surface-raised',
        '--muted',
        '--item-hover',
      ] as const) {
        expect(
          contrast(mutedFg, palette.get(surface)!),
          `${mode} ${surface}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`${mode}: --accent-text is at least 4.5:1 on background, surface, surface-raised and muted`, () => {
      const accentText = palette.get('--accent-text')!
      expect(accentText).toBeDefined()
      for (const surface of ['--background', '--surface', '--surface-raised', '--muted'] as const) {
        expect(
          contrast(accentText, palette.get(surface)!),
          `${mode} ${surface}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`${mode}: feedback *-text tokens clear 4.5:1 on background, surface and /10 tints`, () => {
      for (const tone of ['success', 'warning', 'destructive', 'info'] as const) {
        const text = palette.get(`--${tone}-text`)!
        const fill = palette.get(`--${tone}`)!
        for (const surface of ['--background', '--surface'] as const) {
          const bg = palette.get(surface)!
          expect(contrast(text, bg), `${mode} --${tone}-text on ${surface}`).toBeGreaterThanOrEqual(
            4.5,
          )
          const tint = composite(fill, bg, 0.1)
          expect(
            contrast(text, tint),
            `${mode} --${tone}-text on ${tone}/10@${surface}`,
          ).toBeGreaterThanOrEqual(4.5)
        }
      }
    })

    it(`${mode}: --chart-1..6 clear 3.0:1 on --muted`, () => {
      const muted = palette.get('--muted')!
      for (const n of [1, 2, 3, 4, 5, 6] as const) {
        expect(
          contrast(palette.get(`--chart-${n}`)!, muted),
          `${mode} --chart-${n}`,
        ).toBeGreaterThanOrEqual(3.0)
      }
    })
  }
})

// ─── #649 contrast and palette tokens ─────────────────────────────────────────

const PALETTES = [
  ['light', lightTokens],
  ['dark', dark],
  ['carsickyak light', cyLight],
  ['carsickyak dark', cyDark],
] as const

const EVENT_NAMES = [
  'default',
  'blue',
  'violet',
  'green',
  'red',
  'amber',
  'pink',
  'cyan',
  'indigo',
  'teal',
  'orange',
  'rose',
  'sky',
  'fuchsia',
  'lime',
] as const

describe('#649 — contrast pins', () => {
  it('light --success-text and --warning-text are the deepened values', () => {
    expect(lightTokens.get('--success-text')).toEqual([20, 116, 55])
    expect(lightTokens.get('--warning-text')).toEqual([168, 74, 8])
  })

  it('light success and warning text clear 4.5:1 on their own /10 tint over every surface', () => {
    for (const tone of ['success', 'warning'] as const) {
      for (const surface of ['--background', '--surface', '--surface-raised'] as const) {
        const tint = composite(lightTokens.get(`--${tone}`)!, lightTokens.get(surface)!, 0.1)
        expect(
          contrast(lightTokens.get(`--${tone}-text`)!, tint),
          `${tone} on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  for (const [mode, palette] of PALETTES) {
    it(`${mode}: --muted-foreground clears 4.5:1 on --accent-subtle`, () => {
      expect(
        contrast(palette.get('--muted-foreground')!, palette.get('--accent-subtle')!),
      ).toBeGreaterThanOrEqual(4.5)
    })

    it(`${mode}: --destructive-foreground clears 4.5:1 on the solid --destructive-hover`, () => {
      expect(palette.get('--destructive-hover')).toEqual([185, 28, 28])
      expect(
        contrast(palette.get('--destructive-foreground')!, palette.get('--destructive-hover')!),
      ).toBeGreaterThanOrEqual(4.5)
    })

    it(`${mode}: warning text clears 4.5:1 on the leaderboard and point badge tints`, () => {
      const text = palette.get('--warning-text')!
      const fill = palette.get('--warning')!
      for (const surface of ['--background', '--surface'] as const) {
        const row = composite(fill, palette.get(surface)!, 0.1)
        expect(contrast(text, composite(fill, palette.get(surface)!, 0.15))).toBeGreaterThanOrEqual(
          4.5,
        )
        expect(contrast(text, composite(fill, row, 0.15)), surface).toBeGreaterThanOrEqual(4.5)
      }
    })

    // WCAG 1.4.11: the bar is what shows the value. --accent-text on --muted is pinned at 4.5 above.
    it(`${mode}: the warning Progress bar clears 3:1 on its --muted track`, () => {
      expect(
        contrast(palette.get('--warning-text')!, palette.get('--muted')!),
      ).toBeGreaterThanOrEqual(3)
    })

    it(`${mode}: every --event-* colour carries --event-foreground at 4.5:1`, () => {
      for (const name of EVENT_NAMES) {
        expect(
          contrast(palette.get('--event-foreground')!, palette.get(`--event-${name}`)!),
          name,
        ).toBeGreaterThanOrEqual(4.5)
      }
    })
  }

  it('carsickyak --destructive-text clears 4.5:1 on every surface, pine --surface-raised included', () => {
    expect(cyLight.get('--destructive-text')).toEqual([165, 20, 20])
    expect(cyDark.get('--destructive-text')).toEqual([254, 170, 170])
    for (const palette of [cyLight, cyDark]) {
      for (const surface of ['--background', '--surface', '--surface-raised', '--muted'] as const) {
        expect(
          contrast(palette.get('--destructive-text')!, palette.get(surface)!),
          surface,
        ).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('declares the overlay and switch thumb tokens', () => {
    expect(lightTokens.get('--overlay')).toEqual([0, 0, 0])
    expect(lightTokens.get('--switch-thumb')).toEqual([255, 255, 255])
  })
})

// ─── Form control edges and hover text ────────────────────────────────────────

describe('control contrast pins', () => {
  // Exact values: each is the first step along its hue that clears 3:1 where a control sits, so a
  // form looks no heavier than it must.
  it.each([
    ['light', lightTokens, [143, 143, 145]],
    ['dark', dark, [105, 105, 113]],
    ['carsickyak light', cyLight, [133, 128, 118]],
    ['carsickyak dark', cyDark, [133, 133, 146]],
  ] as const)('%s: --input is the smallest step past 3:1', (_mode, palette, value) => {
    expect(palette.get('--input')).toEqual(value)
  })

  it('leaves --border, which draws dividers and cards, as it was', () => {
    expect(PALETTES.map(([, palette]) => palette.get('--border'))).toEqual([
      [228, 228, 231],
      [39, 39, 42],
      [200, 211, 196],
      [70, 70, 77],
    ])
  })

  for (const [mode, palette] of PALETTES) {
    const background = palette.get('--background')!
    const surface = palette.get('--surface')!
    const raised = palette.get('--surface-raised')!
    // A page, a card, and a hovered table row (`surface-raised/50`) on either.
    const under = {
      background,
      surface,
      'hovered row': composite(raised, background, 0.5),
      'hovered row on a card': composite(raised, surface, 0.5),
    }

    it.each(['--input', '--accent-text'] as const)(
      `${mode}: %s, an unchecked or checked edge, clears 3:1 on the page, a surface and a hovered row`,
      (token) => {
        for (const [name, fill] of Object.entries(under)) {
          expect(contrast(palette.get(token)!, fill), name).toBeGreaterThanOrEqual(3)
        }
      },
    )

    it(`${mode}: the switch thumb clears 3:1 on the off track`, () => {
      expect(
        contrast(palette.get('--switch-thumb') ?? [255, 255, 255], palette.get('--input')!),
      ).toBeGreaterThanOrEqual(3)
    })

    // A hovered Button, Badge or Send keeps its resting text colour, so a consumer's own survives.
    it(`${mode}: --accent-foreground is the hover text too, 4.5:1 on --accent-hover`, () => {
      const text = palette.get('--accent-foreground')!
      expect(palette.get('--accent-hover-foreground')).toEqual(text)
      expect(contrast(text, palette.get('--accent-hover')!)).toBeGreaterThanOrEqual(4.5)
    })
  }
})
