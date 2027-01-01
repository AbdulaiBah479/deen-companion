// Service worker: makes the app installable and usable offline.
//  • static files (/_next/static, icons): cache-first
//  • the public Quran/hadith/dua data: shown at once from what was saved, and refreshed quietly in the background
//  • pages: the network first, but when it takes longer than a few seconds the saved copy is shown instead (a slow connection no
//    longer means a blank screen)
//  • everything else (the AI, circles, lectures, anything personal): network-first, then whatever was saved last time
//  • a page you never opened while online: a friendly /offline page instead of the browser's error
// The Quran can be saved on purpose from Settings → Offline (see src/lib/offline.ts), which writes into the same cache.
// (File revision 6: changing this file makes every phone re-fetch the app shell pages fresh. The cache name stays the same on
//  purpose, so a downloaded Quran is never wiped by an update.)
const CACHE = 'deen-v5'
const SHELL = ['/offline', '/dashboard', '/quran', '/prayer', '/dhikr', '/more', '/duas', '/hadith', '/tafsir', '/journey', '/books', '/guides', '/qibla', '/qada', '/journal', '/giving', '/baby-names', '/halal', '/converter', '/icon.svg', '/icon-192.png']

// Never keep these on a device: the owner's control room, the scheduler, reports, reminder sign-ups, accounts and AI questions.
// (They can contain account e-mails or personal text, and a saved copy would outlive signing out.)
const PRIVATE = (path) => /^\/(api\/(admin|cron|push|report|ai|where|account)|admin|login|signup|auth)(\/|$)/.test(path)

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // each one separately, so a single failure doesn't stop the rest
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && !k.startsWith('deen-audio')).map((k) => caches.delete(k))))
      // clean up anything private an earlier version of this file may have saved
      .then(() => caches.open(CACHE))
      .then((c) => c.keys().then((reqs) => Promise.all(reqs.filter((r) => PRIVATE(new URL(r.url).pathname)).map((r) => c.delete(r)))))
      .then(() => self.clients.claim())
  )
})

// Saved recitation (Settings → Offline). Audio players ask for byte ranges ("Range: bytes=0-"), so a saved file must be answered
// with a proper 206 slice, otherwise seeking and some browsers' playback break. Anything not saved goes to the network as usual.
const AUDIO_CACHE = 'deen-audio-v1'
async function savedAudio(req) {
  const hit = await caches.open(AUDIO_CACHE).then((c) => c.match(req.url))
  if (!hit) return fetch(req)
  const type = hit.headers.get('content-type') || 'audio/mpeg'
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '')
  if (!range) return hit
  const buf = await hit.arrayBuffer()
  const size = buf.byteLength
  const start = range[1] === '' ? Math.max(0, size - Number(range[2])) : Number(range[1])
  const end = range[1] === '' || range[2] === '' ? size - 1 : Math.min(Number(range[2]), size - 1)
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } })
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': 'bytes ' + start + '-' + end + '/' + size, 'Accept-Ranges': 'bytes' },
  })
}

// Public, same-for-everyone data that changes rarely: safe to show from the saved copy while a fresh one is fetched.
const PUBLIC_DATA = (path) => /^\/api\/(quran|names|duas|hadith|tafsir|learn)(\/|$)/.test(path)
// Next.js asks for the data of a page (not the page itself) with an RSC header or an _rsc parameter: keep those live.
const isRsc = (req, url) => req.headers.get('RSC') === '1' || url.searchParams.has('_rsc')

function staleWhileRevalidate(event, req) {
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req)
      const refresh = fetch(req)
        .then((res) => {
          if (res.ok) event.waitUntil(cache.put(req, res.clone()).catch(() => {}))
          return res
        })
        .catch(() => null)
      if (hit) {
        event.waitUntil(refresh) // keep the worker alive until the fresh copy is saved
        return hit
      }
      const res = await refresh
      if (res) return res
      if (req.mode === 'navigate') return (await caches.match('/offline')) || Response.error()
      return Response.error()
    })
  )
}

// Network first; if it has not answered within SLOW_MS and a saved copy exists, show the saved copy (the fresh one is still saved for next time).
const SLOW_MS = 3500
function networkThenSaved(event, req) {
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const fetching = fetch(req)
        .then((res) => {
          if (res.ok) event.waitUntil(cache.put(req, res.clone()).catch(() => {}))
          return res
        })
        .catch(() => null)
      const hit = await cache.match(req)
      if (!hit) return (await fetching) || (await caches.match('/offline')) || Response.error()
      const winner = await Promise.race([fetching, new Promise((r) => setTimeout(() => r('slow'), SLOW_MS))])
      if (winner === 'slow') {
        event.waitUntil(fetching)
        return hit
      }
      return !winner || winner.status >= 500 ? hit : winner
    })
  )
}

const isStatic = (url) => url.pathname.startsWith('/_next/static/') || /\.(svg|png|ico|webp|woff2?)$/.test(url.pathname)

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Recitation, and the adhan recordings once the app has saved the one you chose (so the adhan works offline).
  if (/\.mp3$/.test(url.pathname) || url.pathname.startsWith('/adhan/')) {
    event.respondWith(savedAudio(req))
    return
  }
  if (url.origin !== self.location.origin) return // other CDN requests go straight to the network
  if (req.mode === 'navigate' && !url.search) {
    if (url.pathname === '/login' || url.pathname === '/signup') {
      // Public entry points only. Never store an authentication response.
      event.respondWith(fetch(req).catch(() => Response.redirect(url.origin + '/offline')))
      return
    }
    if (url.pathname === '/sponsor') {
      // Match the server redirect even when only the destination is cached.
      event.respondWith(Promise.resolve(Response.redirect(url.origin + '/donate#support-deen')))
      return
    }
  }
  if (url.pathname === '/api/client-error' || url.pathname === '/api/health' || PRIVATE(url.pathname)) return // never cache these

  if (isStatic(url)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              event.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}))
            }
            return res
          })
      )
    )
    return
  }

  if (!isRsc(req, url)) {
    if (req.mode === 'navigate') return networkThenSaved(event, req)
    if (PUBLIC_DATA(url.pathname)) return staleWhileRevalidate(event, req)
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone()
          event.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}))
        }
        return res
      })
      .catch(() =>
        caches.match(req).then((hit) => {
          if (hit) return hit
          // Not saved: for pages show the offline page; for data requests let the app handle the failure.
          if (req.mode === 'navigate') return caches.match('/offline').then((p) => p || Response.error())
          return Response.error()
        })
      )
  )
})

// ── Prayer reminders (Web Push) ────────────────────────────────────────────────────────────────────────────────────────────
// The server sends { title, body, url, tag }. We show it even when no page of the app is open.
self.addEventListener('push', (event) => {
  let m = { title: 'Prayer reminder', body: '', url: '/prayer', tag: 'prayer' }
  try {
    if (event.data) m = { ...m, ...event.data.json() }
  } catch {
    if (event.data) m.body = event.data.text()
  }
  event.waitUntil((async () => {
    // An in-app alarm may have just notified the same phone. Update it quietly.
    const visible = await self.registration.getNotifications({ tag: m.tag }).catch(() => [])
    const recent = visible.some(n => n.tag === m.tag && Date.now() - n.timestamp < 15 * 60_000)
    await self.registration.showNotification(m.title, {
      body: m.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: m.tag, // a newer reminder replaces an older one for the same prayer
      // A manual sound check should alert again even when the previous test is visible.
      renotify: m.tag === 'prayer-test' || !recent,
      data: { url: m.url },
    })
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/prayer'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) if ('focus' in w) return w.navigate(target).then(() => w.focus()).catch(() => w.focus())
      return self.clients.openWindow(target)
    })
  )
})
