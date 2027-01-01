// Prayer reminders that arrive even when the app is closed (Web Push — free, built into every modern browser).
//
// How it fits together:
//   1. In the Prayer page you switch reminders on; the browser gives us a private "push address" (a subscription).
//   2. We store it (in the free Upstash Redis) with your rounded position, time zone, calculation method and the prayers you want.
//   3. A scheduler calls /api/push/dispatch every few minutes (a GitHub Action, or cron-job.org). For each subscription we work out,
//      on the server and with the same on-device maths, whether a prayer's time has just arrived, and send a small push message.
//   4. The service worker (public/sw.js) shows it, even if no page is open.
// Nothing here knows who you are: no name, no email, no account — only the push address and a ~100 m position.
import { createHash } from 'node:crypto'
import webpush from 'web-push'
import { computeTimes, localDay, minutesNowIn, paramsFor } from './prayer-calc'
import { toHijri, addDays } from './hijri'
import { suggestTopic, topicById } from './khutbah'
import { redis, redisConfigured } from './redis'
import { hadithOfDay, verseOfDay } from './data'

import { EXTRA_IDS, LEADS, PRAYERS, prayerTag, type ExtraKey, type PrayerKey } from './push-shared'
export { LEADS, PRAYERS, type ExtraKey, type PrayerKey }
const NAMES: Record<PrayerKey, { en: string; ar: string }> = {
  fajr: { en: 'Fajr', ar: 'الفجر' },
  dhuhr: { en: 'Dhuhr', ar: 'الظهر' },
  asr: { en: 'Asr', ar: 'العصر' },
  maghrib: { en: 'Maghrib', ar: 'المغرب' },
  isha: { en: 'Isha', ar: 'العشاء' },
}

export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } }
export type Reminder = { sub: PushSub; lat: number; lng: number; tz: string; method: number; prayers: PrayerKey[]; leadMin: number; created: number; extras?: ExtraKey[] }

export const pushConfigured = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY && redisConfigured())

// ───────── validation ─────────
// Browsers hand out push addresses on a handful of well-known services. Only those are accepted, so nobody can make our server
// send requests to an address of their choosing. (Tests add their own fake server with PUSH_ALLOW_HOSTS.)
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^updates-autopush\.(stage\.)?mozaws\.net$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/]

export function allowedEndpoint(endpoint: string): boolean {
  let u: URL
  try {
    u = new URL(endpoint)
  } catch {
    return false
  }
  const extra = (process.env.PUSH_ALLOW_HOSTS || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (extra.includes(u.host)) return u.protocol === 'http:' || u.protocol === 'https:'
  return u.protocol === 'https:' && !u.username && !u.password && PUSH_HOSTS.some((r) => r.test(u.hostname))
}

const b64url = /^[A-Za-z0-9_-]+={0,2}$/
export function validTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length > 64) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export function parseReminder(body: unknown): Reminder | null {
  if (!body || typeof body !== 'object') return null
  const b = body as Record<string, unknown>
  const s = b.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined
  if (!s || typeof s.endpoint !== 'string' || s.endpoint.length > 600 || !allowedEndpoint(s.endpoint)) return null
  const p256dh = s.keys?.p256dh
  const auth = s.keys?.auth
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || !b64url.test(p256dh) || !b64url.test(auth) || p256dh.length > 120 || auth.length > 40) return null
  const lat = Number(b.lat)
  const lng = Number(b.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  const method = Number(b.method)
  if (!Number.isInteger(method) || !paramsFor(method)) return null
  if (!validTimeZone(b.tz)) return null
  const prayers = (Array.isArray(b.prayers) ? b.prayers : []).filter((p): p is PrayerKey => (PRAYERS as readonly string[]).includes(p as string))
  if (!prayers.length) return null
  const leadMin = LEADS.includes(Number(b.leadMin)) ? Number(b.leadMin) : 0
  const extras = [...new Set((Array.isArray(b.extras) ? b.extras : []).filter((x): x is ExtraKey => EXTRA_IDS.includes(x as string)))]
  return {
    sub: { endpoint: s.endpoint, keys: { p256dh, auth } },
    lat: Number(lat.toFixed(3)), // ~100 m is plenty for prayer times, and is all we keep
    lng: Number(lng.toFixed(3)),
    tz: b.tz,
    method,
    prayers: [...new Set(prayers)],
    leadMin,
    created: Date.now(),
    ...(extras.length ? { extras } : {}),
  }
}

export const subId = (endpoint: string) => createHash('sha256').update(endpoint).digest('base64url').slice(0, 22)

// ───────── which reminders are due now? (pure, tested) ─────────
const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

export function dueNow(r: Pick<Reminder, 'lat' | 'lng' | 'tz' | 'method' | 'prayers' | 'leadMin'>, now: Date, windowMin: number) {
  // Look ahead by the requested lead. The prayer date, not the scheduler date,
  // identifies the event even when two overlapping runs straddle midnight.
  const end = new Date(now.getTime() + r.leadMin * 60_000)
  const here = minutesNowIn(r.tz, end)
  const out: { prayer: PrayerKey; time: string; day: string; remaining: number }[] = []
  const days = [{ date: end, minute: here }]
  if (here < windowMin - 1) days.push({ date: new Date(end.getTime() - (here + 1) * 60_000), minute: here + 1440 })
  for (const { date, minute } of days) {
    const times = computeTimes(r.lat, r.lng, r.method, date, r.tz)
    if (!times) continue
    for (const prayer of r.prayers) {
      const late = minute - minutesOf(times[prayer])
      if (late >= 0 && late < windowMin) {
        out.push({ prayer, time: times[prayer], day: dayIn(r.tz, date), remaining: Math.max(0, r.leadMin - late) })
      }
    }
  }
  return out
}

// ───────── the extra (sunnah) reminders ─────────
// Times are relative to the day's prayer times at the user's place; the calendar day, weekday and Hijri day are that place's own.
// Hijri days come from the Umm al-Qura calendar (a calculation; the moon-sighting day can differ by one).
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function dueExtras(r: Pick<Reminder, 'lat' | 'lng' | 'tz' | 'method'> & { extras?: ExtraKey[] }, now: Date, windowMin: number): { extra: ExtraKey; message: ReturnType<typeof extraMessage> }[] {
  if (!r.extras?.length) return []
  const times = computeTimes(r.lat, r.lng, r.method, now, r.tz)
  if (!times) return []
  const here = minutesNowIn(r.tz, now)
  const day = localDay(now, r.tz)
  const weekday = day.getDay()
  const hijriDay = toHijri(day).day
  const at = (hhmm: string, plus: number) => (minutesOf(hhmm) + plus) % 1440
  const hit = (target: number) => (here - target + 1440) % 1440 < windowMin
  const out: { extra: ExtraKey; message: ReturnType<typeof extraMessage> }[] = []
  for (const e of r.extras) {
    let ok = false
    let detail = ''
    if (e === 'adhkar-morning') ok = hit(at(times.fajr, 30))
    else if (e === 'adhkar-evening') ok = hit(at(times.asr, 30))
    else if (e === 'weekly-gift') ok = weekday === 5 && hit(at(times.dhuhr, 60))
    else if (e === 'review-hifz') ok = hit(at(times.sunrise, 45))
    else if (e === 'check-habits') ok = hit(at(times.isha, 15))
    else if (e === 'daily-ayah') {
      ok = hit(at(times.sunrise, 60))
      detail = dayIn(r.tz, now)
    } else if (e === 'daily-hadith') {
      ok = hit(at(times.dhuhr, 30))
      detail = dayIn(r.tz, now)
    } else if (e === 'kahf') ok = weekday === 5 && hit(at(times.sunrise, 30))
    else if (e === 'khutbah-topic') {
      ok = weekday === 4 && hit(at(times.maghrib, 30))
      const fri = addDays(day, 1)
      detail = suggestTopic(toHijri(fri), Math.floor(fri.getTime() / (7 * 86400_000)))
    } else if (e === 'fast-mon-thu') {
      ok = (weekday === 0 || weekday === 3) && hit(at(times.maghrib, 30))
      detail = WEEKDAY[(weekday + 1) % 7]
    } else if (e === 'fast-white') {
      ok = hijriDay >= 12 && hijriDay <= 14 && hit(at(times.maghrib, 30))
      detail = String(hijriDay + 1)
    }
    if (ok) out.push({ extra: e, message: extraMessage(e, detail) })
  }
  return out
}

// A notification shows only a couple of lines: cut at a word, never in the middle of one.
export function short(t: string, max = 170): string {
  const clean = t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').replace(/:(?=[A-Z])/g, ': ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).replace(/[,;:.\s]+$/, '') + '…'
}

export function extraMessage(e: ExtraKey, detail = '') {
  switch (e) {
    case 'weekly-gift':
      return { title: 'Friday giving', body: 'Review your giving or choose a cause.', url: '/donate', tag: 'deen-weekly-gift' }
    case 'review-hifz':
      return { title: 'Memorization review', body: 'Review the verses you are learning.', url: '/hifz', tag: 'deen-review-hifz' }
    case 'check-habits':
      return { title: 'Daily deeds', body: 'Take a moment to check in on your habits.', url: '/habits', tag: 'deen-check-habits' }
    case 'adhkar-morning':
      return { title: 'Morning adhkar 🌅', body: 'Begin the day remembering Allah.', url: '/duas', tag: 'sunnah-adhkar-morning' }
    case 'adhkar-evening':
      return { title: 'Evening adhkar 🌇', body: 'A few minutes of remembrance before the night.', url: '/duas', tag: 'sunnah-adhkar-evening' }
    case 'daily-ayah': {
      const v = detail ? verseOfDay(detail, 'en') : null
      if (!v) return { title: 'A verse for today 📖', body: 'Open the app for today’s verse.', url: '/dashboard', tag: 'sunnah-ayah' }
      return { title: `Verse of the day · ${v.verse_key}`, body: short(v.translations[0]?.text ?? ''), url: `/quran/${v.surah}`, tag: 'sunnah-ayah' }
    }
    case 'daily-hadith': {
      const h = detail ? hadithOfDay(detail) : null
      if (!h) return { title: 'A hadith for today 📚', body: 'Open the app for today’s hadith.', url: '/hadith', tag: 'sunnah-hadith' }
      return { title: `Hadith of the day · ${h.book} ${h.number}`, body: short(h.text), url: '/hadith', tag: 'sunnah-hadith' }
    }
    case 'kahf':
      return { title: 'Jumu‘ah mubarak 🕌', body: 'A Friday sunnah: read Surat al-Kahf today.', url: '/quran/18', tag: 'sunnah-kahf' }
    case 'khutbah-topic':
      return { title: 'Tomorrow is Jumu‘ah 🎙️', body: `A suggested sermon topic: ${topicById(detail)?.title ?? 'Taqwa'}.`, url: `/khutbah?topic=${encodeURIComponent(detail)}`, tag: 'sunnah-khutbah' }
    case 'fast-mon-thu':
      return { title: 'Fasting tomorrow?', body: `Tomorrow is ${detail} — a day the Prophet ﷺ often fasted.`, url: '/prayer', tag: 'sunnah-fast' }
    case 'fast-white':
      return { title: 'The white days', body: `Tomorrow is the ${detail}th of the Hijri month: fasting the 13th, 14th and 15th is a recommended sunnah.`, url: '/calendar', tag: 'sunnah-white' }
  }
}

export function messageFor(prayer: PrayerKey, time: string, leadMin: number, requestedLead = leadMin) {
  const n = NAMES[prayer]
  return {
    title: leadMin > 0 ? `${n.en} in ${leadMin} minute${leadMin === 1 ? '' : 's'}` : `${n.en} — time to pray`,
    body: `${n.ar} · ${time}`,
    url: '/prayer',
    tag: prayerTag(prayer, requestedLead),
  }
}

// The calendar day in the user's time zone, used to send each prayer's reminder once a day.
export const dayIn = (tz: string, now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

// ───────── storage (Redis) ─────────
// The scheduler visits every device every few minutes within one minute of run time, which comfortably handles about this many.
// Past it, new sign-ups are paused (devices already signed up keep working) rather than letting reminders slip late for everyone.
export const MAX_DEVICES = 10_000
export async function roomForDevice(endpoint: string): Promise<boolean> {
  const [n, has] = (await redis([['SCARD', 'push:ids'], ['EXISTS', `push:sub:${subId(endpoint)}`]])) as [number, number]
  return Number(has) === 1 || Number(n) < MAX_DEVICES
}

export async function saveReminder(r: Reminder) {
  const id = subId(r.sub.endpoint)
  await redis([
    ['SET', `push:sub:${id}`, JSON.stringify(r), 'EX', 60 * 60 * 24 * 120], // forgotten after ~4 months of not being refreshed
    ['SADD', 'push:ids', id],
  ])
  return id
}
// The scheduler's heartbeat: when did something last ask the app to send due reminders? Used to warn when nothing is calling it.
export async function markRun(now = Date.now()) {
  await redis([['SET', 'push:lastrun', String(now), 'EX', 7 * 86400]])
}
export async function lastRunAgeMin(now = Date.now()): Promise<number | null> {
  const [raw] = await redis([['GET', 'push:lastrun']])
  const t = Number(raw)
  return Number.isFinite(t) && t > 0 ? Math.max(0, (now - t) / 60_000) : null
}
export const SCHEDULER_STALE_MIN = 20

export async function deleteReminder(endpoint: string) {
  const id = subId(endpoint)
  await redis([['DEL', `push:sub:${id}`], ['SREM', 'push:ids', id]])
}
export async function getReminder(endpoint: string): Promise<Reminder | null> {
  const [raw] = await redis([['GET', `push:sub:${subId(endpoint)}`]])
  return typeof raw === 'string' ? (JSON.parse(raw) as Reminder) : null
}

// The library builds the encrypted message and the signed headers; we send it ourselves with fetch (so it works the same
// everywhere, including a plain-http test server — the library's own sender only speaks https).
export async function sendTo(r: Reminder, message: ReturnType<typeof messageFor>): Promise<'sent' | 'gone' | 'failed' | 'retry'> {
  try {
    const details = webpush.generateRequestDetails(r.sub, JSON.stringify(message), {
      TTL: message.tag === 'prayer-test' ? 60 : 3600,
      urgency: 'high',
      vapidDetails: { subject: process.env.VAPID_SUBJECT || 'mailto:admin@example.com', publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! },
    })
    const res = await fetch(details.endpoint, { method: details.method, headers: details.headers as Record<string, string>, body: details.body ? new Uint8Array(details.body) : undefined, signal: AbortSignal.timeout(8000), cache: 'no-store' })
    if (res.status === 404 || res.status === 410) return 'gone'
    if ([502, 503, 504].includes(res.status) && !res.headers.has('retry-after')) return 'retry'
    return res.ok ? 'sent' : 'failed'
  } catch {
    return 'failed'
  }
}

// Called by the scheduler. Looks at every subscription, sends what is due, never twice for the same prayer on the same day.
export async function dispatch(now: Date, windowMin: number): Promise<{ checked: number; sent: number; removed: number; failed: number }> {
  const [ids] = (await redis([['SMEMBERS', 'push:ids']])) as [string[]]
  const out = { checked: 0, sent: 0, removed: 0, failed: 0 }
  for (let i = 0; i < ids.length; i += 25) {
    const batch = ids.slice(i, i + 25)
    const rows = (await redis(batch.map((id) => ['GET', `push:sub:${id}`]))) as (string | null)[]
    await Promise.all(
      rows.map(async (raw, k) => {
        if (!raw) {
          await redis([['SREM', 'push:ids', batch[k]]]).catch(() => {}) // expired
          return
        }
        out.checked++
        const r = JSON.parse(raw) as Reminder
        const pending = [
          ...dueNow(r, now, windowMin).map(d => ({
            id: d.day + ':' + d.prayer, message: messageFor(d.prayer, d.time, d.remaining, r.leadMin),
          })),
          ...dueExtras(r, now, windowMin).map(d => ({
            id: dayIn(r.tz, now) + ':' + d.extra, message: d.message,
          })),
        ]
        for (const item of pending) {
          const key = 'push:sent:' + batch[k] + ':' + item.id
          const [claimed] = await redis([['SET', key, '1', 'NX', 'EX', 90_000]])
          if (claimed !== 'OK') continue
          const result = await sendTo(r, item.message)
          if (result === 'sent') out.sent++
          else if (result === 'gone') {
            out.removed++
            await deleteReminder(r.sub.endpoint).catch(() => {})
            break
          } else {
            out.failed++
            // Only release a confirmed temporary rejection. On a timeout the
            // provider might already have accepted the notification.
            if (result === 'retry') await redis([['DEL', key]])
          }
        }
      })
    )
  }
  return out
}
