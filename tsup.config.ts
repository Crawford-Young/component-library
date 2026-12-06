import { readdirSync } from 'node:fs'
import { defineConfig } from 'tsup'

const PUBLIC_ENTRIES = {
  index: 'src/index.ts',
  'tailwind/index': 'src/tailwind/index.ts',
  // Server-only (node:crypto); shares no runtime code with the components.
  'feedback-server/index': 'src/feedback-server/index.ts',
} as const

// Internal entries only: not in package.json `exports`, so not public API.
const COMPONENT_ENTRIES = Object.fromEntries(
  readdirSync('src/components/ui', { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => [`components/${d.name}`, `src/components/ui/${d.name}/index.ts`]),
)

// One config, two entries: with a config array, the first config's `clean: true`
// wipes dist/ while the second config's dts build is still writing, which dropped
// dist/tailwind/index.d.ts from the published package.
//
// #214: every component folder is also an ESM entry, so code splitting puts each component
// in its own chunk and dist/index.mjs only re-exports from them. With package.json
// `sideEffects` limited to CSS, a consumer's bundler drops the chunks it never uses, and with
// them their top-level imports of recharts / react-resizable-panels. A single-file bundle
// can't do that: recharts isn't side-effect-free, so its import always survived.
export default defineConfig({
  entry: { ...PUBLIC_ENTRIES, ...COMPONENT_ENTRIES },
  format: ['cjs', 'esm'],
  splitting: true,
  dts: { entry: PUBLIC_ENTRIES },
  clean: true,
  treeshake: true,
  external: [
    'react',
    'react-dom',
    'tailwindcss',
    'tailwindcss-animate',
    'lucide-react',
    'framer-motion',
  ],
  outDir: 'dist',
})
