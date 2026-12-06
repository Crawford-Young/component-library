// company-ops#34: `@crawfordyoung/ui/feedback-server` runs in route handlers, so its built files
// must not pull React or component code. Reads every dist/feedback-server file (and any d.ts
// chunk it references), collects import/require specifiers, and fails on anything outside the
// allowlist.
//
// Usage: pnpm build && node scripts/check-server-entry.mjs
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const dist = resolve('dist')
const entryDir = join(dist, 'feedback-server')
// esbuild may drop the `node:` prefix.
const ALLOWED = /^(node:)?crypto$/
const EXPECTED_FILES = ['index.js', 'index.mjs', 'index.d.ts', 'index.d.mts']
const SPECIFIER = /(?:from\s*|import\s*\(\s*|require\s*\(\s*|import\s+)['"]([^'"]+)['"]/g

const failures = []
for (const name of EXPECTED_FILES) {
  if (!existsSync(join(entryDir, name))) failures.push(`missing dist/feedback-server/${name}`)
}

const seen = new Set()
const queue = readdirSync(entryDir).map((name) => join(entryDir, name))
while (queue.length > 0) {
  const file = queue.pop()
  if (seen.has(file)) continue
  seen.add(file)
  const source = readFileSync(file, 'utf8')
  for (const [, specifier] of source.matchAll(SPECIFIER)) {
    if (specifier.startsWith('.')) {
      const target = resolve(dirname(file), specifier)
      // Only declaration chunks (the widget's wire types) may be shared, and they are checked
      // the same way; runtime code must be self-contained.
      if (/\.d\.m?ts$/.test(target) || /\.d\.m?ts$/.test(file)) {
        const base = target.replace(/\.m?js$/, '')
        const candidates = [`${base}.d.ts`, `${base}.d.mts`].filter(existsSync)
        if (candidates.length === 0)
          failures.push(`${relative(dist, file)} → ${specifier} (missing)`)
        queue.push(...candidates)
      } else {
        failures.push(`${relative(dist, file)} imports runtime chunk ${specifier}`)
      }
    } else if (!ALLOWED.test(specifier)) {
      failures.push(`${relative(dist, file)} imports ${specifier}`)
    }
  }
}

if (failures.length > 0) {
  console.error(`feedback-server entry check FAILED:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log(`feedback-server entry check passed: ${seen.size} files, only node:crypto imported`)
