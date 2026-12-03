# CLAUDE.md — @crawfordyoung/ui Component Library

**Domain:** web — inherits `~/code/CLAUDE.md` (universal) → `~/code/web/CLAUDE.md` (stack + Definition of Done).

This file overrides specific rules from `~/code/CLAUDE.md` for this repository. All rules not overridden below remain in effect.

## Project Overview

`@crawfordyoung/ui` is a published npm package — a production-quality React component library. It is **not a Next.js app**. The build target is a reusable library consumed by other projects.

## Package identity

- **Package name**: `@crawfordyoung/ui`
- **Current version**: tracked by Changesets
- **npm scope**: `@crawfordyoung`

## Wave status

| Wave        | Components                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Status                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| vis-W1      | `WeekCalendarView` chip affordances gate on their view-level handler (`onEventEdit`/`onEventDelete`/`onEventToggleComplete`/`onEventToggleLock`); shift+drag recurrence-select requires `onEventEdit`. A consumer wiring none of them now gets a genuinely read-only calendar instead of chips mutating local state with nowhere to send it                                                                                                                                                                                                                                                                                                                                                                                                                                          | Merged to main (0.29.1) |
| strate-16   | strate#16: `ContextGauge`, `AgentNodeCard`, `Transcript` compound (Claude Code-style console parts, `timestamp` slot on each), `ResizablePanelGroup` over `react-resizable-panels`; fixes the missing `dist/tailwind/index.d.ts` (tsup config array: the first config's `clean` wiped the second's dts — now one config, two entries). `dimmed` never uses opacity on text (axe contrast)                                                                                                                                                                                                                                                                                                                                                                                            | Merged to main (0.30.0) |
| cl-132      | #132 (for strate#17): `StatusDot` (working / needs-you / idle / done; `label` → `role="img"`, else decorative), Badge `warning` variant, `AgentNodeCard` dot via `StatusDot`; `@tanstack/react-table` peer narrowed `>=8` → `^8` (v9 dropped `useReactTable`, so the barrel import threw under Bun)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Merged to main (0.31.0) |
| cl-133      | #133 (for strate#27): `DataTable` tree rows (`getSubRows`, `expanded`/`onExpandedChange`/`defaultExpanded`, `getRowLabel`, `getRowId`, expand-all) and keyboard-operable sorting (header `<button>` + `aria-sort`), `StackedBarChart`, `DayTimeline` (`kinds` prop: key/label/lane, colors cycle `--chart-n`); `--chart-1..6` tokens (+ `bg-chart-n` utilities)                                                                                                                                                                                                                                                                                                                                                                                                                      | Merged to main (0.31.0) |
| cl-135      | #135 (for strate#51): `StatTile` (`dl` KPI tile: `delta` = signed fraction `change` + `goodWhen` + comparison `label`, `hint`, `unavailable` reason, `muted` zero; better/worse also as sr-only text), `TrendChart` (recharts lines in `StackedBarChart`'s API; null/missing = a gap, optional muted `background` bars on their own hidden axis); internal `chart-parts` shared with `StackedBarChart`                                                                                                                                                                                                                                                                                                                                                                               | Merged to main (0.31.0) |
| cl-136      | #136 (for strate#54): `Sparkbars` (per-row bars scaled to the row max, zero = muted stub) and `InlineStackedBar` (8px bar split by share, caller-picked `--chart-n` token per segment, optional label line); both `role="img"` + hover title                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Merged to main (0.31.0) |
| cl-nodecard | strate#109: `Badge` `asChild` (badge look on a span, valid inside a button); `AgentNodeCard` `lane` / `charge` / `cost` slots; `AgentNodeCharge` chip whose charge source is sr-only text in the card's accessible name, not title-only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Merged to main (0.32.0) |
| cl-147      | #147: `size="touch"` (96px, larger type, 32px icons) on `Button`, `Toggle` (icon over label) and `ToggleGroup` (size flows to items; `orientation="vertical"` stacks a rail)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Merged to main (0.33.0) |
| cl-152      | #152 (for edge-deck#3): `AgentNodeRing` — circular canvas node (context ring around a state disc, `root` / `default` / dense dot sizes, `selected`, needs-you outline, `nudgeAt` / `hardStopAt` set the ring tone via `contextGaugeTone`); state label uses `text-foreground` in light theme (axe contrast)                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Merged to main (0.34.0) |
| cl-sweep    | #137 `StackedBarChart` missing value = gap (`—`), not 0; #134 `DataTable` tree depth as sr-only "Level N, " in the first cell; #153 `--{success,warning,destructive,info}-text` tokens (light: the -700 shades) used by `StatTile`, `Alert`, `AgentNodeCard`; toned `Alert` descriptions use `foreground`, light-theme axe on those stories; #159 dense `AgentNodeRing` focus is an outline so the needs-you halo survives; #128 verified fixed (0.30.0 ships `dist/tailwind/index.d.ts`)                                                                                                                                                                                                                                                                                            | Merged to main (0.36.0) |
| cl-167      | #167: `WeekCalendarView` day-header button and `CalendarEventChip` trigger take their accessible name from visible content (no `aria-label` override; time range / "N-day streak" as sr-only text) so axe 4.14 `label-content-name-mismatch` passes; `@axe-core/playwright` ^4.14                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Merged to main (0.36.1) |
| cl-186      | #186: `styles.css` reset + `body` rules in the `base` cascade layer (spelled `@layer b\61se` — Tailwind 3 throws on a literal `@layer base` without `@tailwind base`), so v4 consumers' `border-*` utilities win; reset scoped `html *` to outrank v4 preflight in either import order; preset `borderColor.DEFAULT` = `--border` for v3 preflight; `CommandItem` `data-[disabled=true]:` (cmdk writes `"false"`); uncontrolled `Sidebar` starts collapsed below `md` (effect, SSR-safe)                                                                                                                                                                                                                                                                                             | Merged to main (0.36.2) |
| cl-185      | #185: `CalendarEventChip` event popover dialog named by the event title (`aria-label`, so edit mode and `renderEventPopover` content keep a name), `WeekCalendarView` create popover named "New event"; axe e2e opens the popover in both themes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Merged to main (0.36.2) |
| cl-139      | #139: `FilterChip` and `ChartLegend` (+ props types) exported from the barrel, both `forwardRef` with native prop passthrough (`chart-parts/index.ts` exposes only `ChartLegend`); `ChartLegendItem.color: ChartToken` 1..6 (not a class; invalid values draw a neutral swatch); `ChartToken` moved to chart-parts, still exported once via `InlineStackedBar`; `DayTimeline` legend renders `ChartLegend`; `Badge` base class `whitespace-nowrap`                                                                                                                                                                                                                                                                                                                                   | Merged to main (0.37.0) |
| cl-138      | #138 (for strate#69): `Button` `size="xs"` (28px in-row action); `ListRow` (root row takes `ref` / `className` / props, so a hover or `aria-current` background spans the action; `leading` / label / `meta` / `action` slots, `null` / `false` render nothing; `asChild` makes the consumer's button/link the main hit area, `action` its sibling so interactive elements never nest); chip → popover list story (`Badge` `asChild` trigger); `Badge` now `forwardRef` (trigger ref survives React 18); its `asChild` + `warning` verified in src and dist                                                                                                                                                                                                                          | Merged to main (0.37.0) |
| cl-191      | #191 (for edge-deck#2): `LiveFeed` (`role="log"` scroll frame, newest at the bottom; follows with an instant jump while at the end, since a smooth follow swallowed a wheel scroll-up mid-animation; an upward scroll stops following and shows a "Back to live" pill, smooth unless reduced motion, that resumes and focuses the log; `size="touch"` pill, `onFollowChange`; frame and log are `relative`), `FeedEventRow` (on `ListRow`: `icon` / `name` / `detail` + relative age in `<time dateTime>` from one shared 1s clock via `useSyncExternalStore`, null server snapshot so SSR is stable; the ticking compact age is aria-hidden and AT gets a fixed local time, so the log (`aria-relevant="additions"`) never re-announces ages), `ListRow` `size="touch"` (96px main) | Merged to main (0.39.0) |
| cl-206      | #206 (from scheduling-advisor#99): `CalendarEventChip` popover opens `bottom` when neither side of the chip has room for its 288px width (phones), else `right` as before; width capped at `100vw - 1rem`; `WeekCalendarView` `PhoneWidth` story + e2e reading the popover rect at 390 / 1280px                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Merged to main (0.39.1) |
| cl-207      | #207 (for scheduling-advisor#106): `lockLabel` / `unlockLabel` on `CalendarEventChip` and `WeekCalendarView` (threaded to every chip) name the lock button per state; defaults stay "Lock event" / "Unlock event"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Merged to main (0.40.0) |
| cl-212      | #212: `CalendarEventChip` lock button drops `aria-pressed` and stays an action button named for what a press does (`lockLabel` / `unlockLabel`, defaults "Lock event" / "Unlock event"), so screen readers stop announcing the state twice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Merged to main (0.41.0) |
| cl-214      | #214: per-component ESM/CJS chunks (tsup code splitting, one internal entry per component folder) so consumers that never render charts ship no recharts / react-resizable-panels (Next fixture: client JS 493 → 186 KB gzip); public `exports`, types and the 274 export names unchanged; `just bundle-check` in CI                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Merged to main (0.39.1) |
| cl-219      | #219 (for edge-deck): `AgentNodeRing` `haloWidth` (px, default 2) drives the needs-you halo through `--agent-node-halo` (disc outline width + offset, dense ring spread); a canvas passes `screenPx / zoom`; `ZoomedOut` story at 1/3 scale; e2e reads computed halo × scale (default ≈ 0.67px on screen, compensated 2px)                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Merged to main (0.41.0) |
| cl-218      | #218: light `--muted-foreground` `113 113 122` → `111 111 120` (smallest step past AA on `--muted`: 4.40 → 4.53:1; dark unchanged); `tests/unit/tokens.test.ts` pins muted-foreground on `--muted` in both themes and on every light surface                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Merged to main (0.40.0) |
| cl-210      | #210: overlay open/close animations scoped `motion-safe:` (`data-[state=…]:animate-in` outranked `motion-reduce:animate-none` on specificity; Dialog / AlertDialog / Sheet had no animation reduce rule): Popover, DropdownMenu, ContextMenu, Select, NavigationMenu, HoverCard, Dialog, AlertDialog, Sheet, Tooltip, plus Accordion / Collapsible height animations; `reduced-motion.spec.ts` opens/closes each under reduce and asserts no running keyframes                                                                                                                                                                                                                                                                                                                       | Merged to main (0.41.0) |
| cl-217      | #217 (for strate#195): `DataTable` column `meta` typed by exported `DataTableColumnMeta` (no TanStack `ColumnMeta` augmentation): `pinned: 'left'` makes the first column sticky (opaque `bg-background`, `bg-surface` on row hover = the row's hover blend, divider as an inset shadow since a sticky cell's `border-r` stays behind in border-collapse), `className` on th + td; `PinnedFirstColumn` story; `data-table-pinned.spec.ts` reads positions after scroll in both themes                                                                                                                                                                                                                                                                                                | Merged to main (0.41.0) |
| cl-195      | #195: `ToggleGroup` adopts `@radix-ui/react-toggle-group` 1.2's roles (`type="single"` → `radiogroup` of `radio`, `type="multiple"` → `toolbar` of `aria-pressed` buttons); range back to `^1.2.1`, Dependabot ignore dropped. Consumers querying `role="group"` must switch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Merged to main (0.41.0) |
| cl-228      | #228 (for edge-deck#49): `AgentNodeRing` `interactive={false}` renders the same node as a non-focusable `<div role="group">` (no `aria-pressed`; `selected` as sr-only text), typed so click/focus props are rejected; a runtime `interactive={flag}` overload takes the shared props and either ref; `ComponentProps` resolves to the button variant; story + bounding-box parity e2e at every size and state                                                                                                                                                                                                                                                                                                                                                                       | Merged to main (0.41.0) |
| cl-222      | #222 (from scheduling-advisor#100/#118): `CalendarEventChip` cluster buttons are square 24×24px targets around the same 12px icons (axe `target-size`; square because browsers hit-test `rounded-full`), edge to edge with the title reserve at the cluster's width, and not rendered below `sm` and on any coarse (touch) pointer (a phone column is narrower than the cluster, which ate the trigger's taps), where the popover carries lock (`lockLabel` / `unlockLabel`) beside complete; `TimeInput` steppers `min-w-6`; light current-time label `text-accent-subtle-foreground` (2.53:1 → AA), dark keeps `text-primary`; `tests/e2e/calendar-a11y.spec.ts` turns `target-size` on and reads real boxes in both themes                                                        | Merged to main (0.41.0) |
| cl-229      | #229: `DataTable` "No results." colSpan = `getVisibleLeafColumns().length` (grouped defs counted top-level groups); the message is a `sticky left-0` span in an unpinned `p-0` cell so it stays in the scroll frame in a wide table, pinned first column or not; `EmptyWide` / `EmptyWideUnpinned` stories, `data-table-empty.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                               | Merged to main (0.41.1) |

> Full wave history → [docs/WAVES.md](./docs/WAVES.md). Shipped versions are also in CHANGELOG.md and git.

Every repo-doc edit lands in the wave branch BEFORE merge — reflect runs pre-PR (after final task + user QA) and its proposals ship in the wave PR. The wave's own status row is written in the wave branch as the post-merge truth ("Merged to main (vX)") — it becomes true at merge; verify the version at publish (`npm view`) and correct in the next wave's branch if a concurrent wave stole the number. (Reordered 2026-07-16 — the old post-merge-flip convention forced micro docs PRs #96 et al.)

## Key differences from the root CLAUDE.md

- **Bundler**: tsup (not Next.js build) — outputs ESM + CJS + `.d.ts`
- **Per-component chunks (#214)**: every `src/components/ui/<name>/` is also an internal tsup entry (`dist/components/<name>.*`, not in `exports`) with code splitting, so `dist/index.mjs` is only re-exports and a consumer's bundler drops chunks it never uses. A single-file bundle shipped recharts + react-resizable-panels to every consumer (Turbopack can't tree-shake one module). New component folders need an `index.ts` (the entry glob reads every folder). `just bundle-check` builds a Next fixture against `dist/` and fails if a Button/Card/Badge page ships chart or panel code; CI runs it in Build
- **No app router, no server components, no server actions** — this is a pure component library
- **No database, auth, or backend concerns**
- **Storybook is the dev environment** — `just dev` starts Storybook, not a Next.js dev server
- **Releases via Changesets** — always run `just changeset` before opening a PR for a new component wave
- **Additional dependency**: `@tanstack/react-table` — used by DataTable; install with `pnpm add @tanstack/react-table`
- **Additional dependency**: `framer-motion` (>=12) — peer dep for motion primitives (ScrollReveal, StaggerReveal); install with `pnpm add framer-motion`

## Search indexing — `ui.crawfordyoung.dev` is noindex-by-HEADER (adsense-w1, 2026-07-28)

The deployed Storybook host must stay out of search results: it is a component gallery with no publisher content, and an AdSense review of the `crawfordyoung.dev` property should never reach it.

- **The exclusion is `vercel.json`'s `X-Robots-Tag: noindex, nofollow` on `/(.*)`. `public/robots.txt` deliberately says `Allow: /`.**
- **Do not "fix" that Allow into a `Disallow: /`.** The two are not additive — a Disallow destroys the header's precondition. Googlebot never fetches a disallowed URL, so it would never receive the noindex, and this host has been serving 200 long enough to plausibly be indexed already: disallowing would freeze whatever is in the index, permanently, because recrawl can never discover the noindex. The result reads as "definitely deindexed" and guarantees the opposite. `robots.txt` carries a comment block saying so; this entry is the second copy, because the file-local comment only helps someone already editing that file.
- If this host ever gains real content and should be indexed, drop the header block from `vercel.json` — `robots.txt` needs no change either way.

## Extension conventions (slot generalization, 2026-07-21)

Every component maps to one class; its extension mechanism is fixed by the class:

| Component class                                             | Extension mechanism                                                                                                                 |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Primitive** (button, input, badge, dialog parts…)         | `asChild` + `className` + full prop passthrough.                                                                                    |
| **Composed shell** (panels, cards, headers, app-shell)      | Named `ReactNode` slots (`header`, `actions`, `footer`) or compound parts. All `title`-class props are `ReactNode`, never `string`. |
| **Stateful interior** (calendar, forms, drag/optimistic UI) | Headless hook owns state; typed render-prop slots receive ctx; the lib ships presets composed from the same parts + ctx apps get.   |

**Hard rules:**

1. **No new domain-typed props on shells.** A prop encoding app domain (streak, locked, activityId) goes through a slot or app-side composition. This anti-pattern produced 6 calendar waves of typed-prop additions while the existing `renderEventPopover` slot sat unused.
2. **Slot ctx objects are versioned API.** Every ctx interface is exported and documented. Presets consume the exact same ctx as apps — if a preset can be built from the parts, the ctx is sufficient; if not, the ctx is wrong, not the preset.

> Gate and story-authoring gotchas → this repo's `.claude/skills/cl-gates/SKILL.md` (read before running gates or writing a story).

## Time semantics (calendar components)

- **Invariant (2026-07-07):** typed/displayed times (`TimeInput`, chip time labels, edit-popover Start/End) are always the viewer's LOCAL wall-clock. Stored `CalendarEvent.start`/`.end` ISO strings are real instants (`Date.toISOString()`), not a local-clock encoding — the same instant reads as a different clock time in a different viewer timezone, by design. Day membership (which grid day an event/chip belongs to, whether an event spans midnight) is always derived from a parsed `Date`'s local getters (`getFullYear`/`getMonth`/`getDate`/`getHours`), never from slicing the ISO string's own written digits (`.substring()`, `.slice()`) — that substring reflects whichever offset the string happens to carry (an explicit offset, or UTC for a bare `Z`), not the viewer's local calendar day, and is the root cause class of the wave-2.4L UTC-display bugs (`buildIso`/`toTimeSlot`, chip/popover time display, `WeekCalendarView` overnight-splitting all had this bug independently before the fix).
- **This retires any earlier "UTC parts intentional" assumption.** If you find code or a comment asserting that reading UTC digits off an ISO string is deliberate, it predates this invariant and is a bug, not a design choice — fix it to parse-then-read-local instead.
- `lib/time`'s `buildIso(date, time)` / `toTimeSlot(iso)` are the canonical local-wall-clock helpers: `buildIso` builds a real instant from an `HH:MM` local time on `date`'s local day; `toTimeSlot` extracts the local `HH:MM` back out of an instant. Prefer them over hand-rolled `Date` arithmetic in new calendar-adjacent code.

## Component requirements (Definition of Done)

Every component must have, before merging:

- [ ] Implementation in `src/components/ui/<name>/<name>.tsx`
- [ ] Barrel export in `src/components/ui/<name>/index.ts`
- [ ] Re-exported from `src/index.ts`
- [ ] Vitest unit tests at 100% coverage in `src/components/ui/<name>/<name>.test.tsx`
- [ ] Storybook story in `stories/ui/<name>.stories.tsx`
- [ ] Axe-clean (covered by Playwright E2E in `tests/e2e/accessibility.spec.ts`)
- [ ] Dark-mode-first styling using design token utilities only (no hardcoded colors)
- [ ] Forwarded ref if it wraps a DOM element

## File structure

```
src/
  components/ui/<name>/
    <name>.tsx         # component implementation
    <name>.test.tsx    # Vitest unit tests
    index.ts           # barrel export
  lib/
    utils.ts           # cn() utility
    utils.test.ts
    motion.ts          # motion design token constants (MOTION, EASE, EASE_CSS, STAGGER, SPRING_MAGNETIC)
    motion.test.ts
  styles/
    tokens.css         # CSS custom property design tokens
    base.css           # base resets
    index.css          # entry — imports tokens + base
  tailwind/
    preset.ts          # cyUIPreset — Tailwind config preset
    index.ts           # barrel export
  index.ts             # library entry — re-exports all components
stories/
  foundation/          # MDX docs (Colors, Typography)
  ui/                  # one .stories.tsx per component
tests/
  e2e/
    accessibility.spec.ts   # Playwright axe tests for all components
  mocks/
    handlers.ts
    server.ts
  setup.ts
```

## Justfile commands

```
just dev              # Storybook at localhost:6006
just test             # Vitest with 100% coverage
just e2e              # Playwright axe E2E (runs against the dev server on :6006, not a built bundle)
just check            # lint + typecheck + test + e2e
just build            # tsup + css build script
just storybook-build  # build Storybook static output
just changeset        # create a new changeset
just version          # apply changesets (bump versions)
just publish          # publish to npm (CI handles this)
```

## Release workflow

1. Implement components on `feat/wave-N`
2. Run `just changeset` — choose `minor` for new components, `patch` for fixes
3. Open PR → CI must fully pass
4. On merge to `main`, the release workflow opens a **Version Packages** PR
5. Merging that PR publishes to npm automatically

> **Changeset is required before reflect.** Run `just changeset` before running `claude-md-management:reflect` at wave end — reflect is the last step, not changeset.

## Changeset rules

- Run `just changeset` before opening a PR for any wave with new components or behavior changes — choose `minor` for new components, `patch` for fixes.
- **The changeset CLI is interactive** — in non-interactive sessions, write `.changeset/<kebab-name>.md` directly (frontmatter: `'@crawfordyoung/ui': minor`).
- **Backtick-wrap `*` globs in changeset summaries** (e.g. `` `--motion-*` ``) — pre-commit Prettier rewrites bare `*...*` as `_..._` emphasis, silently corrupting the CHANGELOG text.
- **devDependency upgrades belong in a separate housekeeping PR** — not bundled into feature or coverage PRs. Mixing them can break the release workflow (the changesets action may create a malformed "Version Packages" PR).
- Test-only changes and internal refactors do not need a changeset.
- **Planned version numbers are provisional.** A checklist's "→ 0.X.0" is a plan-time guess — a concurrent wave merging first takes the number (2026-07-16: wave 16 took 0.22.0 mid-wave-3L; 3L shipped as 0.23.0). Changesets computes the real version at `chore: version packages` time. Before quoting a number in a PR body, release report, or consumer gate: `npm view @crawfordyoung/ui version` + check origin/main's `package.json`.
- **After resolving a merge/rebase conflict in a prettier-formatted MD file (this file's wave table especially), run `pnpm prettier --write <file>` BEFORE `git rebase --continue`** — hand-edited table rows won't match prettier's column widths and fail the lint gate a full gate-cycle later (2026-07-16: awk-inserted 3L row cost one `just check` rerun).

## MD file update rule

After every completed task or merged wave, update:

- **This file** — wave status table, any new conventions
- **`README.md`** — component table, any new install/usage instructions
- **`~/code/docs/component-library/`** — planning docs if a plan was in use
