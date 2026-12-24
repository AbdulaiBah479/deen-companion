// USB trial only. Run after building with Node 24 and tests/register-ts.mjs.
// Subscriptions and rounded locations live only in this process's memory.
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import webpush from 'web-push'
import { dispatch, markRun } from '../src/lib/push.ts'

const keyFile = '.env.phone.local'
if (!existsSync(keyFile)) {
  const keys = webpush.generateVAPIDKeys()
  writeFileSync(keyFile, 'VAPID_PRIVATE_KEY=' + keys.privateKey + '\nVAPID_PUBLIC_KEY=' + keys.publicKey + '\n', { flag: 'wx', mode: 0o600 })
}
process.loadEnvFile(keyFile)
if (existsSync('.env.local')) process.loadEnvFile('.env.local')
if (!process.env.NEXT_PUBLIC_CONTACT_EMAIL) throw Error('Set a public contact for push delivery')
process.env.VAPID_SUBJECT = 'mailto:' + process.env.NEXT_PUBLIC_CONTACT_EMAIL
const token = randomBytes(32).toString('hex')
// Explicitly requested USB diagnostic. Never retry an ambiguous delivery.
let testPending = process.argv.includes('--test-once')
async function testOnce() {
  if (members.size !== 1) return console.log('TEST skipped: expected one phone')
  const entry = values.get('push:sub:' + [...members][0])
  if (!entry) return console.log('TEST skipped: phone missing')
  const { sub } = JSON.parse(entry.value)
  try {
    const result = await fetch('http://127.0.0.1:3195/api/push/test', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }), signal: AbortSignal.timeout(15000),
    })
    console.log(new Date().toISOString(), 'TEST', result.status, result.ok ? 'accepted by provider' : 'not accepted')
  } catch { console.log('TEST delivery status unknown') }
}
const values = new Map()
const members = new Set()
function command([op, key, value, ...args]) {
  const current = values.get(key)
  if (current?.until <= Date.now()) values.delete(key)
  switch (op) {
    case 'GET': return values.get(key)?.value ?? null
    case 'EXISTS': return Number(values.has(key))
    case 'DEL': return Number(values.delete(key))
    case 'SET': {
      if (args.includes('NX') && values.has(key)) return null
      const ttl = args.includes('EX') ? Number(args[args.indexOf('EX') + 1]) : 86400
      values.set(key, { value, until: Date.now() + ttl * 1000 })
      return 'OK'
    }
    case 'INCR': {
      const count = Number(values.get(key)?.value ?? 0) + 1
      values.set(key, { value: count, until: values.get(key)?.until ?? Infinity })
      return count
    }
    case 'PEXPIRE':
      if (values.get(key)?.until !== Infinity) return 0
      values.get(key).until = Date.now() + Number(value)
      return 1
    default:
      if (key !== 'push:ids') throw Error('Unsupported local command')
      if (op === 'SADD') {
        members.add(value)
        if (testPending && process.uptime() < 180) {
          testPending = false
          console.log(new Date().toISOString(), 'TEST scheduled in 45 seconds')
          setTimeout(testOnce, 45000)
        }
        return 1
      }
      if (op === 'SREM') return Number(members.delete(value))
      if (op === 'SMEMBERS') return [...members]
      if (op === 'SCARD') return members.size
      throw Error('Unsupported local command')
  }
}
const store = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/pipeline' || req.headers.authorization !== 'Bearer ' + token) {
    res.writeHead(403).end()
    return
  }
  try {
    let body = ''
    for await (const chunk of req) body += chunk
    res.end(JSON.stringify(JSON.parse(body).map(row => ({ result: command(row) }))))
  } catch { res.writeHead(400).end() }
})
await new Promise(resolve => store.listen(0, '127.0.0.1', resolve))
process.env.UPSTASH_REDIS_REST_URL = 'http://127.0.0.1:' + store.address().port
process.env.UPSTASH_REDIS_REST_TOKEN = token
const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3195'], { stdio: 'inherit', windowsHide: true })
async function tick() {
  try {
    const result = await dispatch(new Date(), 6)
    await markRun()
    console.log(new Date().toISOString(), 'phones', members.size, 'sent', result.sent, 'failed', result.failed)
  } catch { console.error('Local reminder check failed') }
}
const timer = setInterval(tick, 30000)
void tick()
app.on('exit', () => {
  clearInterval(timer)
  store.close()
})
process.on('SIGINT', () => app.kill())
process.on('SIGTERM', () => app.kill())
