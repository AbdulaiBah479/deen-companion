// The browser subscription is simulated. No push provider or location permission is needed.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'msedge', chromiumSandbox: true })
try {
  const context = await browser.newContext({ baseURL: process.env.APP_URL, viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  const writes = []
  let unavailable = true
  await page.addInitScript(() => {
    localStorage.setItem('deen:loc-dismissed', 'true')
    localStorage.setItem('deen:place-auto', 'false')
    localStorage.setItem('deen:place', JSON.stringify({ kind: 'city', city: 'London', country: 'UK', geo: { lat: 51.51, lng: -0.12, tz: 'Europe/London' } }))
    localStorage.setItem('deen:push', JSON.stringify({ on: true, lead: 5, prayers: ['fajr', 'isha'] }))
    PushManager.prototype.getSubscription = async () => ({
      endpoint: 'http://localhost:4010/push/settings',
      toJSON: () => ({ endpoint: 'http://localhost:4010/push/settings' }),
      unsubscribe: async () => true,
    })
  })
  await page.route('**/api/push/subscribe', route => {
    writes.push(route.request().postDataJSON())
    return route.fulfill(unavailable ? { status: 503, json: { error: 'Test outage' } } : { json: { ok: true } })
  })
  await page.goto('/prayer')
  const panel = page.getByTestId('push-reminders')
  const warning = panel.getByRole('alert')
  await warning.getByText(/save your reminder changes/).waitFor()
  unavailable = false
  await warning.getByRole('button', { name: 'Retry' }).click()
  await warning.waitFor({ state: 'hidden' })
  assert.equal(writes.at(-1).tz, 'Europe/London')
  console.log('PASS failed update is visible and can be retried')
  await page.route('**/api/push/test', route => route.fulfill({ json: { ok: true } }))
  await page.evaluate(() => {
    ServiceWorkerRegistration.prototype.getNotifications = async () => [{ tag: 'prayer-test', timestamp: Date.now() }]
  })
  await panel.getByText('Test reminder delivery').click()
  await panel.getByRole('button', { name: 'Send a test reminder' }).click()
  await panel.getByText(/Your browser registered the test/).waitFor()
  assert.ok(await panel.getByRole('button', { name: /Test again in/ }).isDisabled())
  console.log('PASS test receipt and cooldown')
  unavailable = true
  await panel.getByLabel('How early').selectOption('15')
  await warning.waitFor()
  unavailable = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await warning.waitFor({ state: 'hidden' })
  assert.equal(writes.at(-1).leadMin, 15)
  assert.deepEqual(writes.at(-1).prayers, ['fajr', 'isha'])
  console.log('PASS reconnect sends current lead time and prayer selection')
  const moved = page.waitForRequest(req => req.url().endsWith('/api/push/subscribe') && req.postDataJSON().tz === 'Asia/Tokyo')
  await page.evaluate(() => {
    localStorage.setItem('deen:place', JSON.stringify({ kind: 'city', city: 'Tokyo', country: 'Japan', geo: { lat: 35.68, lng: 139.69, tz: 'Asia/Tokyo' } }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'deen:place' }))
  })
  await moved
  await page.getByText(/AH.*Tokyo/).first().waitFor()
  console.log('PASS changing the saved city refreshes the display and reminder zone')
  const toggle = panel.getByRole('checkbox', { name: /even when the app is closed/ })
  await page.route('**/api/push/unsubscribe', route => route.fulfill({ status: 503, json: { error: 'Test outage' } }))
  await toggle.click()
  await panel.getByText(/Could not switch reminders off/).waitFor()
  assert.ok(await toggle.isChecked())
  await page.unroute('**/api/push/unsubscribe')
  await toggle.click()
  await panel.getByText('Reminders are off.').waitFor()
  assert.ok(!await toggle.isChecked())
  console.log('PASS failed unsubscribe keeps the switch on until removal succeeds')

  // Simulate provider delivery in this isolated test browser with no Deen tab open.
  const origin = new URL(process.env.APP_URL).origin
  await context.grantPermissions(['notifications'], { origin })
  const blank = await context.newPage()
  const session = await context.newCDPSession(blank)
  const registration = new Promise(resolve => {
    session.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      const reg = registrations.find(r => r.scopeURL === origin + '/' && !r.isDeleted)
      if (reg) resolve(reg.registrationId)
    })
  })
  await session.send('ServiceWorker.enable')
  const registrationId = await Promise.race([registration, new Promise(resolve => setTimeout(resolve, 5000))])
  assert.ok(registrationId, 'missing worker registration')
  await page.close()
  assert.ok(context.pages().every(p => p.url() === 'about:blank'))
  const tag = 'prayer-fajr'
  await session.send('ServiceWorker.deliverPushMessage', {
    origin, registrationId, data: JSON.stringify({ title: 'Fajr test', body: 'Local test only', tag, url: '/prayer' }),
  })
  let delivered = false
  for (let n = 0; n < 25 && !delivered; n++) {
    await blank.waitForTimeout(200)
    const worker = context.serviceWorkers().find(w => w.url() === origin + '/sw.js')
    if (worker) delivered = await worker.evaluate(async tag => {
      const notes = await self.registration.getNotifications({ tag })
      return notes.some(note => note.title === 'Fajr test' && note.data?.url === '/prayer')
    }, tag)
  }
  assert.ok(delivered, 'no notification after closing the last Deen tab')
  console.log('PASS simulated Web Push displays with all Deen tabs closed')
  for (const [key, title, expected] of [[tag, 'Repeated prayer', false], ['prayer-test', 'Test one', true], ['prayer-test', 'Test two', true]]) {
    await session.send('ServiceWorker.deliverPushMessage', {
      origin, registrationId, data: JSON.stringify({ title, tag: key, url: '/prayer' }),
    })
    let alert
    for (let n = 0; n < 25 && alert === undefined; n++) {
      await blank.waitForTimeout(200)
      const worker = context.serviceWorkers().find(w => w.url() === origin + '/sw.js')
      if (worker) alert = await worker.evaluate(async ({ key, title }) => {
        const notes = await self.registration.getNotifications({ tag: key })
        return notes.find(note => note.title === title)?.renotify
      }, { key, title })
    }
    assert.equal(alert, expected, title)
  }
  console.log('PASS manual tests alert again while duplicate prayers remain quiet')
} finally {
  await browser.close()
}
