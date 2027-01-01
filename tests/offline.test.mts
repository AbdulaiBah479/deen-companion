// Tests picking app-file names out of a page's HTML for offline saving.  Run: npm run test:offline
import { offlineCount, removeOfflineQuran, assetsIn, surahUrls, OFFLINE_CACHE } from '../src/lib/offline.ts'
import { runInNewContext } from 'node:vm'
import { readFileSync } from 'node:fs'

let fails = 0
const ok = (name: string, cond: boolean, info = '') => {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : ''))
  if (!cond) fails++
}
const html = `<link rel="stylesheet" href="/_next/static/css/abc123.css"/><script src="/_next/static/chunks/main-9f.js" async></script>
<script>self.__next_f.push([1,"static/chunks/app/(app)/quran/%5Bsurah%5D/page-77aa.js"]);self.__next_f.push([1,"/_next/static/chunks/app/layout-1.js"])</script>
<link rel="preload" href="/_next/static/media/font.woff2" as="font"/><img src="/icon.svg"/><a href="/_next/image?url=x">x</a>`
const found = assetsIn(html)
ok('reader and service worker use the same cache', readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8').includes(`const CACHE = '${OFFLINE_CACHE}'`))
ok('finds scripts, styles and fonts in tags and in the page data', found.includes('/_next/static/css/abc123.css') && found.includes('/_next/static/chunks/main-9f.js') && found.includes('/_next/static/media/font.woff2'), found.join())
ok('file names with encoded brackets (dynamic routes) are found', found.includes('/_next/static/chunks/app/(app)/quran/%5Bsurah%5D/page-77aa.js') && found.some((f) => f.includes('%5Bsurah%5D')), found.join())
ok('every entry starts with /_next/static/ and there are no duplicates', found.every((f) => f.startsWith('/_next/static/')) && new Set(found).size === found.length)
ok('ordinary links and images are ignored', !found.some((f) => f.includes('icon.svg') || f.includes('_next/image')))
ok('nothing in, nothing out', assetsIn('').length === 0 && assetsIn('<p>hello</p>').length === 0)
ok('surah URLs: the page and its translated text', surahUrls(2, 'fr').join() === '/quran/2,/api/quran/surah/2?lang=fr')
const saved = new Set(['/quran/1', '/quran/2', '/api/quran/surah/1?lang=en', '/api/quran/surah/2?lang=en', '/api/quran/surah/1?lang=fr'])
const cache = {
  keys: async () => [...saved].map(path => new Request('https://local.test' + path)),
  delete: async (key: Request) => saved.delete(key.url.slice('https://local.test'.length)),
}
Object.defineProperty(globalThis, 'caches', { value: { open: async () => cache } })
Object.defineProperty(globalThis, 'navigator', { value: { serviceWorker: {} } })
await removeOfflineQuran('en')
ok('removing English keeps shared French pages', saved.has('/quran/1') && !saved.has('/quran/2') && await offlineCount('fr') === 1 && await offlineCount('en') === 0)
await removeOfflineQuran('fr')
ok('last translation removes its pages', saved.size === 0)

let navigate!: (event: object) => void
let status = 503
const origin = 'https://local.test'
runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), {
  URL, Response, setTimeout: () => {},
  self: { location: { origin }, addEventListener(name: string, fn: typeof navigate) { if (name === 'fetch') navigate = fn } },
  caches: { open: async () => ({ match: async () => new Response('saved') }) },
  fetch: async () => {
    if (!status) throw Error('Offline')
    return new Response('live', { status })
  },
})
function visit(path: string) {
  let result: Promise<Response> | undefined
  navigate({
    request: { method: 'GET', mode: 'navigate', headers: new Headers(), url: origin + path },
    respondWith(response: Promise<Response>) { result = response },
  })
  return result
}
ok('temporary server failure uses saved page', await (await visit('/dhikr'))?.text() === 'saved')
status = 404
ok('removed page still returns 404', (await visit('/dhikr'))?.status === 404)
ok('private URLs bypass worker', ['/api/where', '/api/admin/overview', '/api/push/status', '/admin', '/api/cron', '/api/report', '/api/ai', '/login?reset=1&code=test', '/signup?code=test', '/auth/callback', '/api/account/check-email'].every(path => !visit(path)))
status = 200
ok('sign-in always fetches live content', await (await visit('/login'))?.text() === 'live')
status = 0
for (const path of ['/login', '/signup']) {
  ok(path + ' redirects to offline help', (await visit(path))?.headers.get('location') === origin + '/offline')
}
ok('legacy giving link works without network', (await visit('/sponsor'))?.headers.get('location') === origin + '/donate#support-deen')

console.log(fails ? `\n${fails} FAILED` : '\nall passed')
process.exit(fails ? 1 : 0)
