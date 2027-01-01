'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import ToolIcon from '@/components/ToolIcon'
import { useAudio } from '@/lib/audio'
import { EMPTY_LEARN, levelOf, liveStreak, type LearnState } from '@/lib/learn'
import { isRtl, useLang } from '@/lib/languages'
import { PRAYER_NAMES } from '@/lib/prayer'
import { minutesNowIn } from '@/lib/prayer-calc'
import { loadPrayerTimes } from '@/lib/prayer-source'
import { DEFAULT_PLACE, type Place } from '@/lib/use-prayer-times'
import { localDateKey, useStored } from '@/lib/storage'
import type { CardInput } from '@/lib/share-card'

type Times = { fajr: string; sunrise: string; dhuhr: string; asr: string; maghrib: string; isha: string; date: string; hijri: string }
type Ayah = { verse_key: string; verse_number: number; surah: number; surahName: string; text_uthmani: string; translations: { text: string }[] }

const CardModal = dynamic(() => import('@/components/CardModal'))

const ORDER = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const clean = (t: string) => t.split(' ')[0]
const minutes = (t: string) => {
  const [h, m] = clean(t).split(':').map(Number)
  return h * 60 + m
}


export default function DashboardPage() {
  const audio = useAudio()
  const { lang, ready: langReady } = useLang()
  const [hadith, setHadith] = useState<string | null>(null)
  const [ayah, setAyah] = useState<Ayah | null>(null)
  const [card, setCard] = useState<CardInput | null>(null)
  const [times, setTimes] = useState<Times | null>(null)
  const [now, setNow] = useState<number | null>(null)
  const [today, setToday] = useState('')
  const [lastRead] = useStored<{ surah: number; verse: number } | null>('deen:lastRead', null)
  const [prayers, , prayersReady] = useStored<Record<string, Record<string, boolean>>>('deen:prayers', {})
  const [kids] = useStored<boolean>('deen:kids', false)
  const [learn] = useStored<LearnState>('deen:learn', EMPTY_LEARN)
  const [place, , placeReady] = useStored<Place>('deen:place', DEFAULT_PLACE)
  const [method] = useStored<number>('deen:method', 2)

  useEffect(() => {
    setToday(localDateKey())
    setNow(Date.now())
    const tick = () => {
      if (!document.hidden) {
        setToday(localDateKey())
        setNow(Date.now())
      }
    }
    const t = setInterval(tick, 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  // Reuse public daily readings briefly when switching tabs.
  useEffect(() => {
    if (!langReady || !today) return
    const controller = new AbortController()
    const load = async (route: string) => {
      const url = `/api/${route}?date=${today}&lang=${lang}`
      const key = 'daily-reading:' + route
      try {
        const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
        if (saved?.url === url && Date.now() - saved.at < 300000) return saved.data
      } catch { /* Storage is optional. */ }
      const res = await fetch(url, { signal: controller.signal })
      if (!res.ok) return null
      const data = await res.json()
      try {
        sessionStorage.setItem(key, JSON.stringify({ url, at: Date.now(), data }))
      } catch { /* The network result is still usable. */ }
      return data
    }
    load('hadith').catch(() => null).then(d => {
      if (!controller.signal.aborted) setHadith(d?.hadith?.text ?? null)
    })
    load('ayah-of-day').catch(() => null).then(d => {
      if (!controller.signal.aborted) setAyah(d?.verse ?? null)
    })
    return () => controller.abort()
  }, [lang, langReady, today])

  // Prayer times for the saved place
  useEffect(() => {
    if (!placeReady) return
    let cancelled = false
    loadPrayerTimes(place, method)
      .then((t) => !cancelled && setTimes(t))
      .catch(() => !cancelled && setTimes(null))
    return () => {
      cancelled = true
    }
  }, [place, placeReady, method, today])

  const upcoming = useMemo(() => {
    if (!times || now === null) return null
    // "now" on the clock of the place the times are for (a saved city can be in another time zone)
    const mins = minutesNowIn(place.kind === 'city' ? place.geo?.tz : undefined, new Date(now))
    const found = ORDER.find((p) => minutes(times[p]) > mins)
    const prayer = found ?? 'fajr'
    const target = minutes(times[prayer]) + (found ? 0 : 24 * 60)
    const diff = target - mins
    return { prayer, time: clean(times[prayer]), inH: Math.floor(diff / 60), inM: diff % 60 }
  }, [times, now, place])

  const doneToday = prayersReady && today ? Object.values(prayers[today] ?? {}).filter(Boolean).length : 0
  const streak = today ? liveStreak(learn, today) : 0
  const lv = levelOf(learn.xp)

  return (
    <div>
      {/* Hero: greeting + next prayer */}
      <section className="rounded-3xl p-5 mb-4 text-white bg-gradient-to-br from-[#0F766E] via-[#0D6B5E] to-[#064E47] relative overflow-hidden shadow-sm">
        <div className="reel-pattern absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative">
          <p className="text-lg opacity-90" dir="rtl" lang="ar">
            السلام عليكم ورحمة الله
          </p>
          <h1 className="text-2xl font-black mb-1">{kids ? 'Assalamu alaikum, friend! 🌟' : 'Assalamu alaikum'}</h1>
          {times && <p className="text-xs opacity-80 mb-3">{times.date} · {times.hijri} AH</p>}
          {upcoming ? (
            <Link href="/prayer" className="block bg-black/20 rounded-2xl px-4 py-3">
              <span className="block text-xs opacity-80">Next prayer</span>
              <span className="flex items-baseline justify-between">
                <span className="text-xl font-black">
                  {PRAYER_NAMES[upcoming.prayer].icon} {PRAYER_NAMES[upcoming.prayer].en} <span className="text-[#E6C86A]">{upcoming.time}</span>
                </span>
                <span className="text-sm font-semibold">
                  in {upcoming.inH > 0 ? `${upcoming.inH}h ` : ''}
                  {upcoming.inM}m
                </span>
              </span>
            </Link>
          ) : (
            <Link href="/prayer" className="block bg-black/20 rounded-2xl px-4 py-3 text-sm">
              Set your location for prayer times →
            </Link>
          )}
        </div>
      </section>

      {/* Progress row */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        {lastRead ? (
          <Link prefetch={false} href={`/quran/${lastRead.surah}`} className="bg-[#0F766E] text-white rounded-2xl p-3">
            <div className="text-[11px] opacity-95">Continue reading</div>
            <div className="font-bold">Surah {lastRead.surah}</div>
          </Link>
        ) : (
          <Link href="/quran" className="bg-[#0F766E] text-white rounded-2xl p-3">
            <div className="text-[11px] opacity-95">Start reading</div>
            <div className="font-bold">The Quran</div>
          </Link>
        )}
        <Link href="/prayer" className="bg-white border border-gray-200 rounded-2xl p-3">
          <div className="text-[11px] text-gray-500">Prayers today</div>
          <div className="font-bold text-[#0F766E]">{doneToday} / 5</div>
        </Link>
        <Link href="/learn" className="bg-white border border-gray-200 rounded-2xl p-3">
          <div className="text-[11px] text-gray-500">Streak · Lv {lv.level}</div>
          <div className="font-bold text-gold">{streak} day{streak === 1 ? '' : 's'}</div>
        </Link>
      </div>

      <nav aria-label="Shortcuts" className="grid grid-cols-4 gap-2 mb-4" data-testid="shortcuts">
        {[
          ['/quran', 'Quran'],
          ['/prayer', 'Prayer Times'],
          ['/qibla', 'Qibla'],
          ['/duas', 'Duas'],
          ['/dhikr', 'Dhikr'],
          kids ? ['/names', '99 Names'] : ['/hadith', 'Hadith'],
          ['/learn', 'Learn'],
          ['/more', 'More'],
        ].map(([href, label]) => (
          <Link key={href} href={href} prefetch={false} className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-white border border-gray-200 p-1 min-h-[82px] active:scale-95 text-center text-xs font-semibold text-gray-700 hover:border-[#0F766E]">
            <span className="text-[#0F766E]"><ToolIcon href={href} size={25} /></span>
            {label}
          </Link>
        ))}
      </nav>

      {/* Ayah of the day */}
      {ayah && (
        <section className="bg-white border border-gray-200 rounded-2xl p-5 mb-4" aria-label="Ayah of the day">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-bold text-gold uppercase tracking-wide">Ayah of the day</div>
            <Link prefetch={false} href={`/quran/${ayah.surah}#v${ayah.verse_number}`} className="text-xs font-bold text-[#0F766E]">
              {ayah.surahName} {ayah.verse_key}
            </Link>
          </div>
          <p className="text-right verse-ar" dir="rtl" lang="ar" style={{ fontSize: 'calc(var(--ar-size) * 0.9)' }}>
            {ayah.text_uthmani}
          </p>
          <p className="text-gray-700 mt-2 verse-tr line-clamp-4" dir={isRtl(lang) ? 'rtl' : 'ltr'}>
            {ayah.translations[0]?.text}
          </p>
          <div className="flex gap-3 mt-3 text-sm font-semibold">
            <button onClick={() => audio.playVerse(ayah.surah, ayah.verse_number)} className="text-[#0F766E]">
              ▶ Listen
            </button>
            <button
              onClick={() =>
                setCard({ arabic: ayah.text_uthmani, text: ayah.translations[0]?.text ?? '', ref: `Quran ${ayah.verse_key}`, title: 'Ayah of the day', hue: 160 })
              }
              className="text-[#0F766E]"
            >
              Share
            </button>

          </div>
        </section>
      )}


      {hadith && (
        <section className="bg-white border border-gray-200 rounded-2xl p-5 mb-2">
          <div className="text-xs font-bold text-gold uppercase tracking-wide mb-2">Hadith of the day</div>
          <p className="text-gray-800 leading-relaxed line-clamp-6">{hadith}</p>
          <Link prefetch={false} href="/hadith" className="text-sm font-semibold text-[#0F766E] mt-2 inline-block">
            Read more →
          </Link>
        </section>
      )}


      {card && <CardModal input={card} onClose={() => setCard(null)} />}
    </div>
  )
}
