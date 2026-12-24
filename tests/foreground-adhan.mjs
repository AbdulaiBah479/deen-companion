import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'msedge', chromiumSandbox: true })
try {
  const page = await browser.newPage({
    baseURL: process.env.APP_URL || 'http://127.0.0.1:3195',
    viewport: { width: 390, height: 844 },
    timezoneId: 'Europe/London', permissions: ['notifications'],
  })
  // London Dhuhr on this date is 12:01 using the default calculation method.
  await page.clock.setFixedTime(new Date('2026-12-23T12:00:52Z'))
  await page.addInitScript(() => {
    localStorage.setItem('deen:loc-dismissed', 'true')
    window.played = []
    document.addEventListener('playing', e => window.played.push(e.target.currentSrc), true)
    const NativeAudio = window.Audio
    window.Audio = class extends NativeAudio {
      constructor(src) {
        super(src)
        this.addEventListener('playing', () => window.played.push(this.currentSrc))
      }
    }
  })
  await page.goto('/prayer')
  await page.getByTestId('prayer-countdown').waitFor()
  await page.getByLabel('Adhan and reminders while the app is open').check()
  await page.getByRole('button', { name: /Test the adhan/ }).waitFor()
  await page.waitForFunction(() => window.played.length > 0)
  await page.locator('a[href="/quran"]:visible').first().click()
  await page.waitForURL('**/quran')
  const notice = page.getByTestId('adhan-ringing')
  await notice.waitFor({ timeout: 15000 })
  assert.match(await notice.innerText(), /Dhuhr/)
  assert.ok(await page.evaluate(() => window.played.filter(url => url.endsWith('/adhan/aaqib-azeez.mp3')).length >= 2))
  await notice.getByRole('button', { name: 'Stop' }).click()
  await notice.waitFor({ state: 'hidden' })
  console.log('PASS scheduled adhan plays and can be stopped after leaving Prayer for Quran')
} finally {
  await browser.close()
}
