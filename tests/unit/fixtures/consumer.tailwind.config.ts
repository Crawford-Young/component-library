import type { Config } from 'tailwindcss'
import { cyUIPreset } from '../../../src/tailwind/preset'

// A consumer's config as the README documents it, loaded by the test stylesheet's `@config`.
const config: Config = {
  presets: [cyUIPreset],
}

export default config
