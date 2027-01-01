'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { EXTRAS, LEADS, PRAYERS, type ExtraKey, type PrayerKey } from '@/lib/push-shared'
import { PRAYER_NAMES } from '@/lib/prayer'
import { useStored } from '@/lib/storage'
import { DEFAULT_PLACE, type Place } from '@/lib/use-prayer-times'

type Saved = { on: boolean; lead: number; prayers: PrayerKey[]; extras?: ExtraKey[] }
const DEFAULT: Saved = { on: false, lead: 0, prayers: [...PRAYERS], extras: [] }

// The browser wants the server's public key as bytes.
function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4)
  const raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

// Where the reminders should be calculated for: the shared position (device time zone) or a saved city (its own time zone).
function whereOf(place: Place): { lat: number; lng: number; tz: string } | null {
  if (place === DEFAULT_PLACE) return null
  if (place.kind === 'coords') return { lat: place.lat, lng: place.lng, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }
  return place.geo ?? null
}

// Prayer page: "Remind me even when the app is closed" (Web Push). Hidden on servers that haven't set reminders up.
export default function PushReminders({ place, method }: { place: Place; method: number }) {
  const [status, setStatus] = useState<{ configured: boolean; publicKey: string | null; schedulerOk?: boolean } | null>(null)
  const [saved, setSaved, ready] = useStored<Saved>('deen:push', DEFAULT)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [supported, setSupported] = useState<boolean | null>(null)
  const [cooldown, setCooldown] = useState(0)
  useEffect(() => {
    if (!cooldown) return
    const id = window.setTimeout(() => setCooldown(n => Math.max(0, n - 1)), 1000)
    return () => window.clearTimeout(id)
  }, [cooldown])
  const lastSent = useRef('')
  const disabling = useRef(false)

  useEffect(() => {
    setSupported('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)
    fetch('/api/push/status')
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => setStatus({ configured: false, publicKey: null }))
  }, [])

  const post = useCallback(
    async (path: string, body: unknown) => {
      const r = await fetch(`/api/push/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Request failed')
    },
    []
  )

  const sync = useCallback(
    async (sub: PushSubscription, s: Saved) => {
      const where = whereOf(place)
      if (!where) throw new Error('Choose your location on this page first, so reminders match your prayer times.')
      await post('subscribe', { subscription: sub.toJSON(), ...where, method, prayers: s.prayers, leadMin: s.lead, extras: s.extras ?? [] })
    },
    [place, method, post]
  )

  // Serialize updates so that a slow response cannot restore the previous city or prayer choices.
  const pending = useRef(Promise.resolve())
  const [syncError, setSyncError] = useState('')
  const zone = whereOf(place)?.tz
  useEffect(() => {
    if (!ready || !saved.on || !status?.configured || !supported) return
    let active = true
    const update = (force = false) => {
      const key = JSON.stringify([place, method, saved, whereOf(place)?.tz])
      pending.current = pending.current.then(async () => {
        if (!active || disabling.current || (!force && key === lastSent.current)) return
        const reg = await navigator.serviceWorker.ready
        const sub = await reg.pushManager.getSubscription()
        if (!active || disabling.current) return
        if (!sub) throw new Error('This browser has no active subscription. Switch reminders off and on again.')
        await sync(sub, saved)
        lastSent.current = key
        if (active) setSyncError('')
      }).catch((e) => {
        lastSent.current = ''
        if (active) setSyncError(e instanceof Error ? e.message : 'Unable to save.')
      })
    }
    const retry = () => update(true)
    const resume = () => { if (!document.hidden) update() }
    update()
    window.addEventListener('online', resume)
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('deen:push-resync', retry)
    return () => {
      active = false
      window.removeEventListener('online', resume)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('deen:push-resync', retry)
    }
  }, [ready, saved, place, method, zone, status, supported, sync])

  if (!status || supported === null) return null
  if (!status.configured) return (
    <p className="text-sm text-gray-600 mb-3" role="status">Background reminders are unavailable right now. Keep Deen open for in-app prayer alarms.</p>
  )
  if (!supported) {
    return <p className="text-xs text-gray-500 mb-3">This browser can’t send reminders when the app is closed. (On iPhone, add Deen Companion to your Home Screen first.)</p>
  }

  async function enable() {
    setBusy(true)
    setMsg('')
    try {
      if (!whereOf(place)) throw new Error('Choose your location on this page first, so reminders match your prayer times.')
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
      if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them in your browser’s site settings to get reminders.')
      const reg = await navigator.serviceWorker.ready
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(status!.publicKey!) }))
      const next = { ...saved, on: true }
      await sync(sub, next)
      lastSent.current = JSON.stringify([place, method, next, whereOf(place)?.tz])
      setSyncError('')
      setSaved(next)
      setMsg('Background reminders enabled. Send a test reminder to check delivery.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not switch reminders on.')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    setMsg('')
    disabling.current = true
    setSyncError('')
    try {
      await pending.current
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await post('unsubscribe', { endpoint: sub.endpoint })
        await sub.unsubscribe()
      }
      lastSent.current = ''
      setSyncError('')
      setSaved({ ...saved, on: false })
      setMsg('Reminders are off.')
    } catch {
      setMsg('Could not switch reminders off. Please try again.')
    } finally {
      disabling.current = false
      setBusy(false)
    }
  }

  async function test() {
    setBusy(true)
    setMsg('')
    try {
      const registration = await navigator.serviceWorker.ready
      const sub = await registration.pushManager.getSubscription()
      if (!sub) throw new Error('Reminders are not switched on yet.')
      const start = Date.now()
      await post('test', { endpoint: sub.endpoint })
      setCooldown(60)
      setMsg('The push service accepted the test. Checking this browser for the notification...')
      for (let i = 0; i < 10; i++) {
        await new Promise(resolve => setTimeout(resolve, 1000))
        const notes = await registration.getNotifications({ tag: 'prayer-test' }).catch(() => [])
        if (notes.some(note => 'timestamp' in note && typeof note.timestamp === 'number' && note.timestamp >= start)) {
          setMsg('Your browser registered the test. Check the notification panel and sound settings if you missed it.')
          return
        }
      }
      setMsg('The push service accepted the test but this browser could not confirm it. Check your notification panel and site permissions.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not send a test.')
    } finally {
      setBusy(false)
    }
  }

  const toggle = (p: PrayerKey) => {
    const has = saved.prayers.includes(p)
    if (has && saved.prayers.length === 1) return // at least one
    setSaved({ ...saved, prayers: has ? saved.prayers.filter((x) => x !== p) : PRAYERS.filter((x) => x === p || saved.prayers.includes(x)) })
  }

  const toggleExtra = (id: ExtraKey) => {
    const cur = saved.extras ?? []
    setSaved({ ...saved, extras: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] })
  }

  return (
    <section className="mb-4 rounded-xl border border-gray-200 bg-white p-3" data-testid="push-reminders">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={saved.on} disabled={busy} onChange={(e) => (e.target.checked ? enable() : disable())} aria-label="Remind me even when the app is closed" />
        Remind me even when the app is closed
      </label>
      {saved.on && status.schedulerOk === false && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2" role="status" data-testid="scheduler-warning">
          Reminders from the server are not running right now, so they may not arrive while the app is closed. Keep the app open for the adhan.
        </p>
      )}
      <p className="text-xs text-gray-500 mt-1">Background reminders use your device notification sound. Keep Deen visible for the full adhan. After travelling, open Prayer and check your location and time zone.</p>
      {saved.on && (
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex flex-wrap gap-3">
            {PRAYERS.map((p) => (
              <label key={p} className="flex items-center gap-1">
                <input type="checkbox" checked={saved.prayers.includes(p)} onChange={() => toggle(p)} />
                {PRAYER_NAMES[p].en}
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2">
            When:
            <select value={saved.lead} onChange={(e) => setSaved({ ...saved, lead: Number(e.target.value) })} aria-label="How early" className="px-2 py-1 rounded-lg border border-gray-300 bg-white">
              {LEADS.map((l) => (
                <option key={l} value={l}>
                  {l === 0 ? 'At prayer time' : `${l} minutes before`}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="pt-1">
            <legend className="text-xs font-semibold text-gray-600 mb-1">Other reminders</legend>
            <p className="text-xs text-gray-600 mb-2">Select only the reminders you want. If you use Deen Alarms, avoid enabling the same reminder twice.</p>
            <div className="space-y-1">
              {EXTRAS.map((x) => (
                <label key={x.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={(saved.extras ?? []).includes(x.id)} onChange={() => toggleExtra(x.id)} />
                  {x.label}
                </label>
              ))}
            </div>
          </fieldset>
          <details>
            <summary className="cursor-pointer py-2 font-semibold">Test reminder delivery</summary>
            <button onClick={test} disabled={busy || cooldown > 0} className="px-3 py-1.5 rounded-lg border border-[#0F766E] text-[#0F766E] font-semibold disabled:opacity-50">
            {cooldown ? 'Test again in ' + cooldown + 's' : 'Send a test reminder'}
          </button>
          </details>
        </div>
      )}
      {saved.on && syncError && (
        <div role="alert" className="text-sm mt-2">
          We couldn’t save your reminder changes. Check your connection and try again.
          <button className="ml-2 underline" onClick={() => window.dispatchEvent(new Event('deen:push-resync'))}>Retry</button>
        </div>
      )}
      {msg && !syncError && (
        <p className="text-xs mt-2 text-[#0F766E]" role="status">
          {msg}
        </p>
      )}
    </section>
  )
}
