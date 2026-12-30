import AxeBuilder from '@axe-core/playwright'
// @ts-nocheck
import { test } from '@playwright/test'
import { appendFileSync } from 'node:fs'
import { openStory } from './story'

/* eslint-disable */
const OUT = process.env['SWEEP_OUT'] ?? 'sweep.jsonl'
const SHARDS = 16
const log = (o: object) => {
  appendFileSync(OUT, JSON.stringify(o) + '\n')
  console.log('SWEEP ' + JSON.stringify(o))
}
for (let s = 0; s < SHARDS; s++) {
  test(`sweep ${s}`, async ({ page, request }) => {
    test.setTimeout(1_500_000)
    const index = await (await request.get('/index.json')).json()
    const ids = Object.values<any>(index.entries).filter((e) => e.type === 'story').map((e) => e.id).filter((_, i) => i % SHARDS === s)
    let id = ''
    page.on('pageerror', (e) => log({ kind: 'pageerror', id, msg: e.message.slice(0, 200) }))
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) log({ kind: 'console', id, msg: m.text().slice(0, 250) }) })
    for (id of ids) {
      for (const bg of ['09090b', 'ffffff']) {
        try {
          await page.setViewportSize({ width: 1280, height: 800 })
          await openStory(page, id, { background: bg })
          const r = await new AxeBuilder({ page }).include('body').options({ rules: { 'target-size': { enabled: true } } }).disableRules(['region', 'landmark-one-main', 'page-has-heading-one']).analyze()
          for (const v of r.violations) log({ kind: 'axe', id, bg, rule: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes[0]?.target.join(' ').slice(0, 160), h: v.nodes[0]?.html.slice(0, 160) })
          if (bg === 'ffffff') continue
          for (const [mode, w, fs] of [['320', 320, ''], ['text200', 640, '200%']] as const) {
            await page.setViewportSize({ width: w, height: 800 })
            await page.evaluate((f) => { document.documentElement.style.fontSize = f }, fs)
            await page.waitForTimeout(150)
            const o = await page.evaluate(() => {
              const vw = document.documentElement.clientWidth
              const out: string[] = []
              const clip: string[] = []
              for (const el of Array.from(document.querySelectorAll<HTMLElement>('#storybook-root *, [role=dialog] *'))) {
                const b = el.getBoundingClientRect()
                const cs = getComputedStyle(el)
                if (b.width < 2 || b.height < 2 || cs.visibility === 'hidden') continue
                const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())
                if (!own) continue
                if (el.scrollHeight > el.clientHeight + 3 && el.clientHeight > 0 && ['hidden', 'clip'].includes(cs.overflowY) && cs.textOverflow !== 'ellipsis' && cs.webkitLineClamp === 'none') clip.push(el.textContent!.trim().slice(0, 40))
                if (b.right > vw + 1) out.push(el.textContent!.trim().slice(0, 40))
              }
              return { sw: document.documentElement.scrollWidth, vw, out: out.slice(0, 4), clip: clip.slice(0, 4) }
            })
            if (o.sw > o.vw + 1 || o.clip.length) log({ kind: 'layout', id, mode, ...o })
          }
          await page.evaluate(() => { document.documentElement.style.fontSize = '' })
        } catch (e) { log({ kind: 'fail', id, bg, msg: String(e).slice(0, 250) }) }
      }
    }
  })
}
