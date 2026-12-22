// Build with the loopback Supabase settings below before running this test.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'

const base = 'http://127.0.0.1:3192'
const api = 'http://127.0.0.1:54321'
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3192'], {
  env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: api, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-only-anon' },
  stdio: 'inherit', windowsHide: true,
})
let browser
try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(base + '/login').then(r => r.ok).catch(() => false)) break
    await sleep(200)
  }
  browser = await chromium.launch({ channel: 'msedge', chromiumSandbox: true })
  const page = await browser.newPage({ serviceWorkers: 'block' })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  let redirect, updated, user
  let interrupted = false
  let failedWrite = false
  const writes = []
  const reads = []
  await page.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === base) {
      if (url.pathname === '/api/account/check-email') return route.fulfill({ json: { ok: true } })
      return route.continue()
    }
    if (url.origin !== api) return route.abort()
    const body = req.postDataJSON() ?? {}
    const reply = (json, status = 200) => route.fulfill({ json, status, headers: { 'access-control-allow-origin': base } })
    if (url.pathname.endsWith('/recover')) {
      redirect = url.searchParams.get('redirect_to')
      return reply({})
    }
    if (url.pathname.endsWith('/signup') || url.pathname.endsWith('/token')) {
      const email = body.email || 'a@example.test'
      const id = email[0].repeat(8) + '-1234-4123-8123-123456789012'
      user = { id, email, role: 'authenticated', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }
      if (url.pathname.endsWith('/signup')) return reply(user)
      if (body.password === 'wrong') return reply({ message: 'Invalid login credentials' }, 400)
      const encode = o => Buffer.from(JSON.stringify(o)).toString('base64url')
      const token = [encode({ alg: 'HS256' }), encode({ sub: id, exp: Math.floor(Date.now()/1000)+3600 }), 'c2ln'].join('.')
      return reply({ user, access_token: token, expires_in: 3600, token_type: 'bearer', refresh_token: 'test' })
    }
    if (url.pathname.endsWith('/user')) {
      if (req.method() === 'PUT') updated = body.password
      return reply(user)
    }
    if (url.pathname.endsWith('/logout')) return reply({})
    if (url.pathname.endsWith('/user_data')) {
      if (req.method() === 'GET') {
        reads.push(url.searchParams.get('user_id'))
        return reply([{ key: 'deen:sample', value: user.email, updated_at: new Date().toISOString() }])
      }
      if (interrupted) {
        failedWrite = true
        return route.abort('internetdisconnected')
      }
      writes.push(...body)
      return reply([])
    }
    return reply({}, 404)
  })
  const submit = name => page.getByRole('button', { name, exact: true }).click()
  const visit = path => page.goto(base + path, { waitUntil: 'domcontentloaded' })
  const fill = async (email, password) => {
    await page.fill('#email', email)
    await page.fill('#password', password)
  }
  await visit('/signup')
  await page.fill('#name', 'Sample')
  await fill('a@example.test', 'sample-123')
  await submit('Sign up')
  await page.getByText(/We sent a confirmation/).waitFor()
  await visit('/login?reset=1')
  await page.getByText(/invalid or expired/).waitFor()
  await fill('a@example.test', 'wrong')
  await submit('Sign in')
  await page.getByText(/Invalid login credentials/).waitFor()
  await submit('Forgot password?')
  await submit('Send reset link')
  await page.getByText(/If an account exists/).waitFor()
  assert.equal(new URL(redirect).origin, base)
  await page.goto(redirect + '&code=sample')
  await page.fill('#password', 'new-password')
  await page.getByLabel('Confirm new password').fill('different')
  await submit('Update password')
  await page.getByText(/passwords do not match/).waitFor()
  assert.equal(updated, undefined)
  await page.getByLabel('Confirm new password').fill('new-password')
  await submit('Update password')
  await page.waitForURL('**/dashboard', { waitUntil: 'domcontentloaded' })
  assert.equal(updated, 'new-password')
  console.log('PASS signup, login error, recovery and password confirmation')
  await visit('/settings')
  await page.waitForFunction(() => localStorage['deen:sample']?.includes('a@example.test'))
  await page.evaluate(() => {
    localStorage['deen:private'] = '"only-a"'
    dispatchEvent(new CustomEvent('deen:changed', { detail: { key: 'deen:private' } }))
  })
  await submit('Sign out')
  await page.waitForFunction(() => localStorage['deen-profile-owner'] === 'guest')
  await visit('/login')
  await page.waitForFunction(() => Object.keys(document.querySelector('#email') || {}).some(k => k.startsWith('__reactProps')))
  await fill('b@example.test', 'sample-123')
  await submit('Sign in')
  await page.waitForURL('**/dashboard', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => localStorage['deen:sample']?.includes('b@example.test'))
  interrupted = true
  await page.evaluate(() => {
    localStorage['deen:second'] = '"only-b"'
    dispatchEvent(new CustomEvent('deen:changed', { detail: { key: 'deen:second' } }))
  })
  for (let i = 0; i < 40 && !failedWrite; i++) await sleep(100)
  assert.ok(failedWrite)
  interrupted = false
  await page.evaluate(() => dispatchEvent(new Event('online')))
  for (let i = 0; i < 40 && !writes.some(row => row.key === 'deen:second'); i++) await sleep(100)
  assert.ok(writes.some(row => row.user_id === user.id && row.key === 'deen:second' && row.value === 'only-b'))
  assert.equal(await page.evaluate(() => localStorage.getItem('deen:private')), null)
  assert.ok(reads.every(filter => filter?.startsWith('eq.')))
  assert.ok(!writes.some(row => row.user_id === user.id && row.key === 'deen:private'))
  assert.deepEqual(errors, [])
  console.log('PASS remote push and pull, sign out and second account isolation')
} finally {
  server.kill()
  await browser?.close()
}
