import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const manifest = JSON.parse(readFileSync('.next/app-path-routes-manifest.json', 'utf8'))
const examples = {
  '/books/[id]': '/books/munqidh',
  '/heritage/[id]': '/heritage/salahuddin',
  '/stories/[id]': '/stories/yusuf',
  '/learn/[path]': '/learn/arabic-1',
  '/learn/[path]/[lesson]': '/learn/arabic-1/a1-article',
  '/library/read': '/library/read?title=Hajj',
}
const routes = Object.entries(manifest)
  .filter(([key, path]) => key.endsWith('/page') && !path.startsWith('/_'))
  .map(([, path]) => examples[path] || path.replace(/\[(surah|ayah|n)\]/g, '1'))
  .filter(path => !process.env.ROUTES || process.env.ROUTES.split(',').includes(path))
if (!routes.length || routes.some(path => path.includes('['))) throw Error('Check page examples')
const browser = await chromium.launch({ channel: 'msedge', chromiumSandbox: true })
let failures = 0
const jobs = ['light', 'dark'].flatMap(theme => routes.map(path => ({ theme, path })))
const count = jobs.length
async function worker() {
  while (jobs.length) {
    const { theme, path } = jobs.shift()
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true,
      colorScheme: theme, serviceWorkers: 'block',
    })
    const issues = []
    page.on('pageerror', error => issues.push(error.message.slice(0, 150)))
    page.on('console', msg => {
      if (msg.type() === 'error' && /hydration|react error/i.test(msg.text())) issues.push(msg.text().slice(0, 150))
    })
    try {
      const response = await page.goto(process.env.APP_URL + path, { waitUntil: 'domcontentloaded', timeout: 20000 })
      if (!response?.ok()) issues.push('HTTP ' + response?.status())
      await page.waitForTimeout(1200)
      if (path === '/quran/1' && await page.getByTestId('location-prompt').count()) issues.push('location prompt interrupts reading')
      if (path === '/dashboard' && !await page.getByTestId('location-prompt').isVisible()) issues.push('missing location choice')
      if (path === '/dhikr' && !await page.getByRole('button', { name: /Count .+0 of 33/ }).count()) issues.push('missing accessible counter')
      if (path === '/donate') {
        const gifts = page.getByTestId('direct-gifts')
        const actions = await gifts.locator('a[aria-label]').evaluateAll(links => links.map(a => [a.hostname, a.protocol, a.target, a.rel]))
        if (actions.length !== 6 || actions.some(([,protocol,target,rel]) => protocol !== 'https:' || target !== '_blank' || !rel.includes('noreferrer'))) issues.push('charity links')
        for (const domain of ['www.welbodipartnership.org','msf.org.uk','muslimhands.org.uk','www.wfp.org']) {
          if (!actions.some(([host]) => host === domain)) issues.push('missing charity ' + domain)
        }
        if (actions.filter(([host]) => host === 'schoolsforsalone.salsalabs.org').length !== 2) issues.push('Sierra Leone gift options')
        if (process.env.CHECK_SUPPORT_EMAIL && !await page.locator('#support-deen a[href^="mailto:"]').count()) issues.push('support contact')
        await page.getByRole('link', { name: 'Sadaqah journal', exact: true }).click()
        if (!page.url().endsWith('#journal')) issues.push('journal navigation')
      }
      if (path === '/reels' && !await page.getByRole('button', { name: /Comments 0/ }).count()) issues.push('missing accessible comments count')
      await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
      issues.push(...await page.evaluate(async theme => {
        const errors = []
        if (document.documentElement.dataset.theme !== theme) errors.push('wrong theme')
        if (document.documentElement.scrollWidth > innerWidth + 1) errors.push('horizontal overflow')
        if (document.body.innerText.trim().length < 10) errors.push('empty page')
        const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] } })
        for (const v of result.violations) errors.push(v.id + ' ' + v.nodes.length + ' ' + v.nodes[0].target.join(' '))
        return errors
      }, theme))
    } catch (error) {
      issues.push(error.message.slice(0, 160))
    } finally {
      await page.context().close()
    }
    if (issues.length) failures++
    console.log(issues.length ? 'FAIL' : 'PASS', theme, path, ...issues)
  }
}
try {
  await Promise.all([worker(), worker()])
} finally {
  await browser.close()
}
console.log(count, 'views checked,', failures, 'with issues')
process.exitCode = failures ? 1 : 0
