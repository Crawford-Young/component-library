// #214: a consumer that never renders charts must not ship recharts or react-resizable-panels.
//
// Builds a tiny Next app the way consumers use this package — a 'use client' module that
// re-exports the whole barrel, and a page that renders only Button, Card and Badge (plus a second page with only MiniMonth) — against
// the packed dist/, then fails if its client chunks carry chart or panel code or exceed the
// gzip budget. A real Next build is the only faithful check: both libraries declare
// `sideEffects: false`, so a plain esbuild bundle drops them even from the old single-file
// dist that Turbopack could not tree-shake.
//
// Usage: pnpm build && node scripts/check-bundle.mjs   (needs network for npm install)
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

// Consumer client JS for this page measured 185,575 B gzip after #214 (~500,000 B before).
const CLIENT_GZIP_BUDGET_BYTES = 230_000
const NEXT_VERSION = '16.5.0'
const REACT_VERSION = '19.3.1'

// Strings that survive minification; each verified present in a consumer build that renders
// StackedBarChart and ResizablePanelGroup.
const FORBIDDEN = {
  recharts: /recharts-(wrapper|surface|legend)/,
  'react-resizable-panels': /data-tabset-collapsed|data-split-id/,
  // `MiniMonthSelectHeader` is its own entry, so a page with only `MiniMonth` ships no Select.
  // Nothing in the fixture renders a Select, so any of its code means the split regressed.
  '@radix-ui/react-select': /--radix-select-trigger-width/,
}

const repo = process.cwd()
const work = mkdtempSync(join(tmpdir(), 'ui-bundle-check-'))
// The fixture's node_modules + .next run to ~700 MB; never leave them behind.
process.on('exit', () => rmSync(work, { recursive: true, force: true }))
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }
// npm install / next build stream to the log, so a failure shows its own output.
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit', env })
const capture = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], env }).toString()

const tarball = capture('pnpm', ['pack', '--pack-destination', work], repo).trim().split('\n').pop()
const pkg = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'))
// Peers at the ranges this repo develops against (devDependencies), not their open `>=`
// ranges, so a new major of a peer can't change or break the check on its own.
const peerVersion = (name) => pkg.devDependencies?.[name] ?? pkg.peerDependencies[name]

const app = join(work, 'app')
mkdirSync(join(app, 'app'), { recursive: true })
mkdirSync(join(app, 'app/mini-month'), { recursive: true })
mkdirSync(join(app, 'lib'))
const files = {
  'package.json': JSON.stringify(
    {
      name: 'ui-bundle-fixture',
      private: true,
      dependencies: {
        ...Object.fromEntries(
          Object.keys(pkg.peerDependencies).map((name) => [name, peerVersion(name)]),
        ),
        '@crawfordyoung/ui': `file:${tarball}`,
        next: NEXT_VERSION,
        react: REACT_VERSION,
        'react-dom': REACT_VERSION,
      },
    },
    null,
    2,
  ),
  // Plain JS: a .tsx fixture makes Next require typescript, which a clean runner lacks.
  'lib/ui.js': "'use client'\nexport * from '@crawfordyoung/ui'\n",
  'app/layout.jsx':
    'export default function RootLayout({ children }) {\n' +
    '  return (<html lang="en"><body>{children}</body></html>)\n}\n',
  'app/page.jsx':
    "import { Badge, Button, Card } from '../lib/ui'\n" +
    'export default function Page() {\n' +
    '  return (<Card><Badge>New</Badge><Button>Go</Button></Card>)\n}\n',
  'app/mini-month/page.jsx':
    // 'use client': the page passes a function prop, which a server page can't hand to a client component.
    "'use client'\nimport { MiniMonth } from '../../lib/ui'\n" +
    'export default function Page() {\n' +
    '  return (<MiniMonth value={new Date(2026, 11, 6)} onValueChange={() => {}} />)\n}\n',
}
for (const [path, body] of Object.entries(files)) writeFileSync(join(app, path), body)

run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], app)
run('npx', ['next', 'build'], app)

const chunksDir = join(app, '.next/static/chunks')
const chunks = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (path.endsWith('.js')) chunks.push(path)
  }
}
walk(chunksDir)

let gzip = 0
const failures = []
for (const path of chunks) {
  const source = readFileSync(path)
  gzip += gzipSync(source).length
  for (const [lib, marker] of Object.entries(FORBIDDEN)) {
    if (marker.test(source.toString()))
      failures.push(`${lib} code in ${path.slice(chunksDir.length + 1)}`)
  }
}
if (gzip > CLIENT_GZIP_BUDGET_BYTES) {
  failures.push(`client JS ${gzip} B gzip > budget ${CLIENT_GZIP_BUDGET_BYTES} B`)
}

console.log(
  `bundle check: ${chunks.length} client chunks, ${gzip} B gzip (budget ${CLIENT_GZIP_BUDGET_BYTES})`,
)
if (failures.length > 0) {
  console.error(`bundle check FAILED:\n  ${failures.join('\n  ')}`)
  process.exit(1)
}
console.log('bundle check passed: no recharts / react-resizable-panels / react-select code')
