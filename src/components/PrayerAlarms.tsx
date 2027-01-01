'use client'

import { useDeviceTools } from '@/components/DeviceTools'

import { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react'
import { ADHANS, DEFAULT_ALARMS, LEAD_CHOICES, adhanById, cleanAlarms, secondsNowIn, upcomingAlarms, type AlarmSettings, type DayTimes, type Mode } from '@/lib/adhan'
import { PRAYER_NAMES } from '@/lib/prayer'
import { PRAYERS } from '@/lib/push-shared'
import { DEFAULT_PLACE, type Place } from '@/lib/use-prayer-times'
import { loadPrayerTimes } from '@/lib/prayer-source'
import { useStored } from '@/lib/storage'

// A notification that also works on phones (Android Chrome only allows them through the service worker).
async function showNote(title: string, body: string, tag: string) {
  try {
    const reg = await navigator.serviceWorker?.ready
    if (reg) return await reg.showNotification(title, { body, icon: '/icon.svg', tag, requireInteraction: false })
  } catch {}
  try {
    new Notification(title, { body, icon: '/icon.svg', tag })
  } catch {}
}

const MODE_LABEL: Record<Mode, string> = { adhan: '🔊 Adhan', notify: '🔔 Notification', off: 'Off' }

// "Reminders & adhan" on the Prayer page: for each prayer choose the adhan, a quiet notification, or nothing; a gentle early reminder;
// and the voice. These work while the app is open (in the browser or installed). The "even when the app is closed" switch below it
// sends a notification from the server instead (a notification cannot play a long adhan; that is a limit of phones).
const Controls = createContext<{
  s: AlarmSettings
  set: (patch: Partial<AlarmSettings>) => void
  turnOn: (on: boolean) => Promise<void>
  testSound: (quiet?: boolean) => Promise<void>
  stopSound: () => void
  ringing: string | null
  msg: string
} | null>(null)

export function AlarmProvider({ children }: { children: React.ReactNode }) {
  const device = useDeviceTools()
  const [place, , ready] = useStored<Place>('deen:place', DEFAULT_PLACE)
  const [method] = useStored('deen:method', 2)
  const [times, setTimes] = useState<DayTimes | null>(null)
  const [loadError, setLoadError] = useState('')
  const timeZone = place.kind === 'city' ? place.geo?.tz : undefined
  const [stored, setStored] = useStored<AlarmSettings>('deen:alarms', DEFAULT_ALARMS)
  const s = cleanAlarms(stored)
  const [msg, setMsg] = useState('')
  const [ringing, setRinging] = useState<string | null>(null)
  const [blocked, setBlocked] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const settingsRef = useRef(s)
  useEffect(() => {
    settingsRef.current = s
  })

  const stopSound = useCallback(() => {
    const a = audioRef.current
    if (a) {
      a.pause()
      a.currentTime = 0
    }
    setRinging(null)
  }, [])

  const playAdhan = useCallback(
    async (label: string) => {
      stopSound()
      const cfg = settingsRef.current
      const file = adhanById(cfg.adhan).file
      const a = audioRef.current ?? new Audio(file)
      if (a.getAttribute('src') !== file) a.src = file
      a.volume = cfg.volume
      a.onended = () => setRinging(null)
      audioRef.current = a
      try {
        await a.play()
        setRinging(label)
        setBlocked(null)
      } catch {
        // The browser refused to start sound without a tap: the notification still shows, and one tap plays it.
        setBlocked(label)
      }
    },
    [stopSound]
  )

  useEffect(() => {
    if (device || !ready || !s.on) return
    let active = true
    let pending = false
    let day = ''
    const date = new Intl.DateTimeFormat('en-CA', { timeZone })
    async function refresh() {
      const today = date.format(new Date())
      if (day === today || pending) return
      pending = true
      try {
        const next = await loadPrayerTimes(place, method)
        if (!next) throw Error()
        if (active) {
          setTimes(next)
          setLoadError('')
          day = today
        }
      } catch {
        if (active) {
          setTimes(null)
          setLoadError('Prayer times unavailable. Alarms will retry when connected.')
        }
      } finally { pending = false }
    }
    setTimes(null)
    void refresh()
    const check = window.setInterval(refresh, 30000)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearInterval(check)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [device, ready, place, method, timeZone, s.on])

  // Schedule every alarm in the next 24 hours; schedule again whenever the times or the settings change.
  const sig = JSON.stringify([times, s, timeZone])
  useEffect(() => {
    if (device || !times || !s.on) return
    const alarms = upcomingAlarms(times, secondsNowIn(timeZone), s)
    const start = Date.now()
    const ids = alarms.map((al) =>
      window.setTimeout(() => {
        if (Date.now() - start - al.delayMs > 60000 || document.hidden) return
        const name = al.prayer === 'sunrise' ? 'Sunrise' : PRAYER_NAMES[al.prayer].en
        if (al.kind === 'lead') void showNote(`${name} in ${al.leadMin} minutes`, 'Time to get ready.', al.key)
        else if (al.kind === 'sunrise') void showNote('Sunrise', 'The time of Fajr has ended.', al.key)
        else {
          void showNote(`${name} — time to pray`, al.mode === 'adhan' ? 'It is time to pray.' : `${PRAYER_NAMES[al.prayer as keyof typeof PRAYER_NAMES].ar}`, al.key)
          if (al.mode === 'adhan') void playAdhan(name)
        }
      }, al.delayMs)
    )
    return () => ids.forEach((id) => window.clearTimeout(id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, device])
  useEffect(() => stopSound, [stopSound])

  // Keep the chosen adhan on the device so it plays without internet.
  const saveOffline = useCallback((file: string) => {
    if (!('caches' in window)) return
    fetch(file)
      .then((r) => (r.ok ? caches.open('deen-audio-v1').then((c) => c.put(new URL(file, location.origin).href, r)) : undefined))
      .catch(() => {})
  }, [])
  useEffect(() => {
    if (s.on) saveOffline(adhanById(s.adhan).file)
  }, [s.on, s.adhan, saveOffline])

  const set = (patch: Partial<AlarmSettings>) => setStored({ ...s, ...patch })

  async function turnOn(on: boolean) {
    setMsg('')
    if (!on) {
      stopSound()
      setBlocked(null)
      return set({ on: false })
    }
    void testSound(true)
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      const perm = Notification.permission === 'denied' ? 'denied' : await Notification.requestPermission()
      if (perm !== 'granted') setMsg('Notifications are blocked, so only the adhan sound will play while this page is open. Allow notifications in your browser’s site settings to also get them.')
    }
    set({ on: true })
  }

  async function testSound(quiet = false) {
    const a = new Audio(adhanById(s.adhan).file)
    a.volume = quiet ? 0.0 : s.volume
    audioRef.current?.pause()
    audioRef.current = a
    try {
      await a.play()
      if (quiet) {
        a.pause()
        a.currentTime = 0
      } else {
        setRinging('Test')
        a.onended = () => setRinging(null)
      }
    } catch {
      if (!quiet) setMsg('This device or browser could not play that recording. Try another one in the list.')
    }
  }

  return (
    <Controls.Provider value={{ s, set, turnOn, testSound, stopSound, ringing, msg: msg || (s.on ? loadError : '') }}>
      {children}
      {(ringing || blocked) && (
        <div className="fixed z-50 bottom-24 inset-x-3 max-w-md mx-auto shadow-lg rounded-lg bg-teal-50 border border-teal-200 p-2 text-sm flex items-center gap-2" role="status" data-testid="adhan-ringing">
          <span className="flex-1">{ringing ? `🔊 Adhan — ${ringing}` : `It is time for ${blocked}. Tap to play the adhan.`}</span>
          {ringing ? (
            <button onClick={stopSound} className="px-3 py-1 rounded-lg bg-[#0F766E] text-white font-semibold">Stop</button>
          ) : (
            <button onClick={() => playAdhan(blocked ?? '')} className="px-3 py-1 rounded-lg bg-[#0F766E] text-white font-semibold">▶ Play</button>
          )}
        </div>
      )}

    </Controls.Provider>
  )
}

export default function PrayerAlarms() {
  const controls = useContext(Controls)
  if (!controls) return null
  const { s, set, turnOn, testSound, stopSound, ringing, msg } = controls
  const sel = 'px-2 py-1.5 rounded-lg border border-gray-300 bg-white text-sm'
  const voice = adhanById(s.adhan)

  return (
    <section className="mb-4 rounded-xl border border-gray-200 bg-white p-3" data-testid="prayer-alarms" aria-label="Reminders and adhan">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={s.on} onChange={(e) => turnOn(e.target.checked)} aria-label="Adhan and reminders while the app is open" />
        Adhan and reminders (while the app is open)
      </label>
      <p className="text-xs text-gray-500 mt-1">Keep Deen visible and your screen awake for the full adhan. For locked-screen notifications, enable background reminders separately.</p>

      {s.on && (
        <div className="mt-3 space-y-3 text-sm">
          <ul className="space-y-1.5">
            {PRAYERS.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <span className="w-20 font-semibold">{PRAYER_NAMES[p].en}</span>
                <select value={s.modes[p]} onChange={(e) => set({ modes: { ...s.modes, [p]: e.target.value as Mode } })} aria-label={`${PRAYER_NAMES[p].en} alarm`} className={`${sel} flex-1`}>
                  {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
                    <option key={m} value={m}>{MODE_LABEL[m]}</option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              Early reminder
              <select value={s.lead} onChange={(e) => set({ lead: Number(e.target.value) })} className={sel} aria-label="Early reminder">
                {LEAD_CHOICES.map((m) => (
                  <option key={m} value={m}>{m === 0 ? 'None' : `${m} min before`}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={s.sunrise} onChange={(e) => set({ sunrise: e.target.checked })} /> Sunrise
            </label>
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              Adhan voice
              <select value={s.adhan} onChange={(e) => set({ adhan: e.target.value })} className={`${sel} flex-1`} aria-label="Adhan voice">
                {ADHANS.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              Volume
              <input type="range" min={0.2} max={1} step={0.1} value={s.volume} onChange={(e) => set({ volume: Number(e.target.value) })} className="flex-1" aria-label="Adhan volume" />
            </label>
            <div className="flex gap-2">
              <details><summary className="cursor-pointer py-2 font-semibold">Sound test</summary>
                <button onClick={() => testSound()} className="px-3 py-1.5 rounded-lg border border-[#0F766E] text-[#0F766E] font-semibold">▶ Test the adhan</button>
              </details>
              {ringing && <button onClick={stopSound} className="px-3 py-1.5 rounded-lg border border-gray-300">Stop</button>}
            </div>
            <p className="text-xs text-gray-500">
              Recording by {voice.credit}, {voice.licence}, from <a href={voice.source} target="_blank" rel="noopener noreferrer" className="underline">Wikimedia Commons ↗</a>. Please listen and choose the one you prefer.
            </p>
          </div>
        </div>
      )}
      {msg && <p className="text-xs text-red-600 mt-2" role="alert">{msg}</p>}
    </section>
  )
}
