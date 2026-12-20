import type { Config } from 'tailwindcss'
import { cyUIPreset } from './src/tailwind/preset'

// Storybook's Tailwind config, loaded by `.storybook/tailwind.css` through `@config`; the files
// it scans are that stylesheet's `@source` lines.
const config: Config = {
  presets: [cyUIPreset],
  darkMode: 'class',
}

export default config
