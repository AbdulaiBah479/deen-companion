// Google Lighthouse (mobile) on key pages.  Run: BASE=https://your-site npm run lighthouse
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import lighthouse from 'lighthouse'
import { launch } from 'chrome-launcher'
const BASE = (process.env.BASE || 'http://localhost:3000').replace(/\/$/, '')
process.env.CHROME_PATH ||= 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const PAGES = (process.env.PAGES || '/,/quran/1,/prayer,/companion').split(',')
const local = process.argv.includes('--local')
const origin = local ? 'http://127.0.0.1:3194' : BASE
const server = local && spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3194'], { windowsHide: true, stdio: 'inherit' })
let chrome
try {
  if (server) {
    for (let i = 0; i < 60; i++) {
      if (server.exitCode !== null) throw Error('Local server failed to start')
      if (await fetch(origin).then(r => r.ok).catch(() => false)) break
      await sleep(250)
    }
  }
  chrome = await launch({ chromeFlags: ['--headless=new'] })
  let low = 0
  for (const p of PAGES) {
    const r = await lighthouse(origin + p, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] })
    const c = r.lhr.categories, a = r.lhr.audits
    const s = Object.fromEntries(Object.entries(c).map(([k, v]) => [k.replace('best-practices', 'practices').slice(0, 8), Math.round(v.score * 100)]))
    const bad = Object.values(s).some((v) => v < 90)
    if (bad) low++
    console.log(`${bad ? 'LOW ' : 'OK  '}${p}  perf ${s.performa}  a11y ${s.accessib}  practices ${s.practice}  seo ${s.seo}  | FCP ${a['first-contentful-paint'].displayValue}  LCP ${a['largest-contentful-paint'].displayValue}  TBT ${a['total-blocking-time'].displayValue}  CLS ${a['cumulative-layout-shift'].displayValue}`)
    if (bad) for (const [id, au] of Object.entries(a)) if (au.score !== null && au.score < 0.9 && au.scoreDisplayMode !== 'informative' && au.details?.type !== 'opportunity') console.log('     -', id, '(' + Math.round(au.score * 100) + ')')
  }
  process.exitCode = low ? 1 : 0
} finally {
  if (server) server.kill()
  await chrome?.kill()
}
