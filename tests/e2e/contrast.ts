/*
 * WCAG 2.x relative luminance and contrast ratio for the e2e specs that read real computed colours
 * (#303). One copy, so a spec never drifts onto a different linearisation threshold.
 */

/** WCAG AA contrast for normal-size text. */
export const AA_TEXT = 4.5
/** WCAG AA contrast for non-text UI parts and focus indicators (SC 1.4.11). */
export const AA_NON_TEXT = 3

const MAX_CHANNEL = 255
/** sRGB linearisation knee, per the corrected WCAG 2.1 definition. */
const SRGB_KNEE = 0.04045
const SRGB_LINEAR_SLOPE = 12.92
const SRGB_OFFSET = 0.055
const SRGB_SCALE = 1.055
const SRGB_GAMMA = 2.4
const LUMA_R = 0.2126
const LUMA_G = 0.7152
const LUMA_B = 0.0722
const FLARE = 0.05

function linear(channel: number): number {
  const v = channel / MAX_CHANNEL
  return v <= SRGB_KNEE ? v / SRGB_LINEAR_SLOPE : ((v + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA
}

/** Relative luminance of an opaque `[r, g, b]` colour, channels 0-255. */
export function luminance([r, g, b]: readonly number[]): number {
  return LUMA_R * linear(r!) + LUMA_G * linear(g!) + LUMA_B * linear(b!)
}

/** Contrast ratio (1-21) between two opaque `[r, g, b]` colours, in either order. */
export function contrast(a: readonly number[], b: readonly number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + FLARE) / (lo! + FLARE)
}
