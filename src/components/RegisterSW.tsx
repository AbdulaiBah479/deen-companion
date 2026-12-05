'use client'

import { useEffect } from 'react'

// The service worker keeps saved copies of pages so the app opens on a slow connection. After a new version of the app goes live,
// an old saved page can point to script files that no longer exist, and the app then looks frozen. When that happens (and we are
// online), drop only the saved PAGES (never the downloaded Quran, recitation or script files) and reload once to get fresh ones.
const SAVED = 'deen-v5'
const HEALED = 'deen:healed-at'

async function heal() {
  try {
    if (!navigator.onLine) return
    const last = Number(localStorage.getItem(HEALED) || 0)
    if (Date.now() - last < 10 * 60 * 1000) return // at most once every ten minutes, so it can never loop
    localStorage.setItem(HEALED, String(Date.now()))
    const cache = await caches.open(SAVED)
    for (const req of await cache.keys()) {
      const p = new URL(req.url).pathname
      const isPage = !p.startsWith('/_next/') && !p.startsWith('/api/') && !/\.(svg|png|ico|webp|woff2?|mp3|js|css)$/.test(p)
      if (isPage) await cache.delete(req)
    }
    const reg = await navigator.serviceWorker?.getRegistration()
    await reg?.update().catch(() => {})
  } catch {}
  location.reload()
}

const isChunkProblem = (m: string) => /ChunkLoadError|Loading chunk|Loading CSS chunk|dynamically imported module|Importing a module script failed/i.test(m)

export default function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {})
    }
    // A script or style file of the app that fails to load.
    const onResource = (e: Event) => {
      const t = e.target as (HTMLElement & { src?: string; href?: string }) | null
      const url = t && (t.src || t.href)
      if (t && /^(SCRIPT|LINK)$/.test(t.tagName) && typeof url === 'string' && url.includes('/_next/static/')) void heal()
    }
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason
      if (isChunkProblem(r instanceof Error ? `${r.name} ${r.message}` : String(r))) void heal()
    }
    window.addEventListener('error', onResource, true)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onResource, true)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])
  return null
}
