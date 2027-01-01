import { chromium, webkit, devices } from 'playwright'
import assert from 'node:assert/strict'

const base = process.env.APP_URL || 'http://localhost:3100'
for (const [name, engine, options] of [
  ['iPhone 14', webkit, {}],
  ['Pixel 7', chromium, { channel: 'msedge', chromiumSandbox: true }],
]) {
  const browser = await engine.launch(options)
  try {
    const ctx = await browser.newContext({ ...devices[name], baseURL: base })
    await ctx.addInitScript(() => localStorage.setItem('deen:loc-dismissed', 'true'))
    const page = await ctx.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', e => { console.error('FAIL', name, e.message); process.exitCode = 1 })
    const check = async (label, action) => {
      try {
        await action()
        console.log('PASS', name, label)
      } catch (e) {
        console.error('FAIL', name, label, e.message.slice(0, 300))
        process.exitCode = 1
      }
    }
    const visit = async path => {
      const res = await page.goto(path, { waitUntil: 'domcontentloaded' })
      assert.equal(res?.status(), 200)
      await page.waitForTimeout(900)
    }
    await check('counter tap and reload', async () => {
      await visit('/dhikr')
      await page.getByTestId('dhikr-counter').tap()
      await page.getByRole('button', { name: /Count SubhanAllah, 1 of 33/ }).waitFor()
      await page.waitForLoadState('networkidle')
      await page.reload()
      await page.getByRole('button', { name: /Count SubhanAllah, 1 of 33/ }).waitFor()
    })
    await check('Prayer and More tabs after reload', async () => {
      for (const [path, heading] of [['/prayer', 'Prayer Times'], ['/more', 'Everything else']]) {
        await page.locator(`nav[aria-label=Main] a[href="${path}"]:visible`).tap()
        await page.waitForURL(base + path)
        await page.getByRole('heading', { name: heading, exact: true }).waitFor()
      }
      await page.getByRole('searchbox', { name: 'Find a tool or page' }).fill('Qibla')
      await page.getByTestId('more-tile').filter({hasText: 'Qibla'}).first().waitFor()
      await page.locator('nav[aria-label=Main] a[href="/quran"]:visible').tap()
      await page.waitForURL(base + '/quran')
    })
    await check('bookmark survives reload', async () => {
      await page.locator('a[href="/quran/1"]:visible').first().tap()
      await page.waitForURL(base + '/quran/1')
      await page.getByRole('button', { name: 'Bookmark verse', exact: true }).first().tap()
      await page.waitForFunction(() => localStorage.getItem('deen:bookmarks')?.includes('1:1'))
      await page.waitForLoadState('networkidle')
      await page.waitForFunction(async () => !!navigator.serviceWorker?.controller && !!await caches.match('/quran/1'))
      await ctx.setOffline(true)
      try {
        await page.reload({waitUntil: 'domcontentloaded'})
        await page.locator('ol > li').nth(6).waitFor()
      } finally {
        await ctx.setOffline(false)
      }
      assert.equal(await page.evaluate(() => localStorage.getItem('deen:bookmarks')), '["1:1"]')
    })
    await check('reader rotates without horizontal scrolling', async () => {
      await visit('/quran/1')
      await page.locator('ol > li').nth(6).waitFor()
      const { width, height } = devices[name].viewport
      for (const size of [{ width: height, height: width }, { width, height }]) {
        await page.setViewportSize(size)
        await page.waitForTimeout(300)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      }
    })
    await check('prayer countdown', async () => {
      await visit('/prayer')
      await page.getByTestId('prayer-countdown').filter({ hasText: /\d+:\d\d/ }).waitFor()
    })
    await check('service worker and offline counter', async () => {
      await visit('/dhikr')
      await page.waitForFunction(() => !!navigator.serviceWorker?.controller)
      await ctx.setOffline(true)
      try {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await page.getByRole('button', { name: /Count SubhanAllah, 1 of 33/ }).tap()
        await page.getByRole('button', { name: /Count SubhanAllah, 2 of 33/ }).waitFor()
      } finally {
        await ctx.setOffline(false)
      }
    })
    await check('forget location keeps saved progress', async () => {
      await page.evaluate(() => {
        localStorage.setItem('deen:coords', JSON.stringify({ lat: 1, lng: 2 }))
        localStorage.setItem('deen:place', JSON.stringify({ kind: 'coords', lat: 1, lng: 2 }))
      })
      await visit('/settings')
      await page.getByRole('button', { name: 'Forget saved location' }).tap()
      await page.getByText('Saved location removed. Automatic location is off.').waitFor()
      assert.ok(await page.evaluate(() => !localStorage.getItem('deen:coords') &&
        !localStorage.getItem('deen:place') && localStorage.getItem('deen:place-auto') === 'false' &&
        localStorage.getItem('deen:bookmarks')?.includes('1:1')))
    })
  } finally {
    await browser.close()
  }
}
