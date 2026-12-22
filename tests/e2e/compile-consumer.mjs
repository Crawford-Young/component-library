// Compiles the consumer stylesheet on stdin with Tailwind 4, to stdout. A process of its own
// because Playwright's TypeScript loader intercepts the `@config` import, which then loads as an
// empty config and drops the preset without an error.
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import tailwindPostcss from '@tailwindcss/postcss'
import postcss from 'postcss'

const base = fileURLToPath(new URL('../..', import.meta.url))
const result = await postcss([tailwindPostcss({ base })]).process(readFileSync(0, 'utf8'), {
  from: fileURLToPath(new URL('consumer.css', import.meta.url)),
})
process.stdout.write(result.css)
