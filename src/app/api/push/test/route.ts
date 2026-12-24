import { NextRequest, NextResponse } from 'next/server'
import { redis } from '@/lib/redis'
import { readJsonLimited } from '@/lib/http'
import { allowedEndpoint, getReminder, pushConfigured, sendTo, subId } from '@/lib/push'
import { clientIp, rateLimit } from '@/lib/ratelimit'

// POST /api/push/test — "Send me a test reminder" button. Body: { endpoint }. Only works for an endpoint that is already subscribed.
export async function POST(request: NextRequest) {
  if (!pushConfigured()) return NextResponse.json({ error: 'Reminders are not set up on this server' }, { status: 503 })
  const limit = await rateLimit(`push-test:${clientIp(request.headers)}`, 10, 60_000)
  if (!limit.ok) return NextResponse.json({ error: 'Please wait a minute before sending another test' }, { status: 429 })
  const body = (await readJsonLimited(request, 2_000)) as { endpoint?: unknown } | null
  if (!body || typeof body.endpoint !== 'string' || !allowedEndpoint(body.endpoint)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  const reminder = await getReminder(body.endpoint).catch(() => null)
  if (!reminder) return NextResponse.json({ error: 'Reminders are not switched on for this device' }, { status: 404 })
  // Both tabs and repeated taps share a cooldown, including ambiguous network failures.
  const key = 'push:manual:' + subId(body.endpoint)
  const [claimed] = await redis([['SET', key, '1', 'NX', 'EX', 60]]).catch(() => [false])
  if (claimed === false) return NextResponse.json({ error: 'Test unavailable. Try again later.' }, { status: 503 })
  if (claimed !== 'OK') return NextResponse.json({ error: 'Wait one minute between test reminders.' }, { status: 429 })
  const result = await sendTo(reminder, {
    title: 'Deen Companion',
    body: 'This is the prayer reminder test you requested.',
    url: '/prayer',
    tag: 'prayer-test',
  })
  return result === 'sent' ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'The browser’s push service did not accept it' }, { status: 502 })
}
