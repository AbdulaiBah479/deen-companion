# ☪ Deen Companion

A free, open Islamic app built on free data and free AI: a Quran-Majeed-style reader (Surah / Juz / Mushaf-page views, tajweed,
word-by-word, tafsir, 13 translations, 6 reciters), **Islamic Reels**, a **Learn** section, prayer times, nine hadith collections,
a **grounded AI companion that degrades gracefully instead of running out**, Quran Identifier, Hifz coach, and more.
Everything works without API keys; keys only unlock the cloud AI and cross-device sync.

> Design note: the reader follows patterns common to the best Quran apps (a Surah/Juz/Page hub, a Mushaf page mode, a
> persistent audio mini-player, per-verse action sheet, day/night/sepia themes). It uses no third-party branding or assets.

## Quick start

```bash
npm install
npm run data        # downloads the Quran (Arabic + 13 translations), page/juz map, word-frequency data and Bukhari/Muslim (~35 MB, once)
cp .env.example .env.local   # optional: add free API keys
npm run dev         # http://localhost:3000
```

`npm run build` also runs the data step automatically (it skips files that already exist).

## Features

**Read & listen** — Surah list, Juz list, 604-page Mushaf view (swipe / ← → keys), Translation or continuous Reading mode, adjustable
Arabic/translation size, Amiri Quran typeface, tajweed colours, word-by-word meaning, 12 tafsirs (English, Arabic, Urdu), bookmarks,
“continue reading”, deep links (`/quran/2#v255`). A global audio mini-player keeps playing while you navigate: continuous play into
the next surah, repeat verse, speed 0.75–1.5×, **25 reciters**, lock-screen controls. Verse sheet: play, save, copy, share,
**share as image**, tafsir, ask AI, make a reel, recite.

**Personal tools** — Make-up prayers and fasts tracker (`/qada`: what you owe, tick it off, streak and pace), reflection journal (`/journal`, private, downloadable), zakat al-Fitr / fidya / kaffarah calculators (`/giving`, you type your local food price), Islamic baby names with meanings (`/baby-names`), and **Reading comfort** in Settings (text size to 150%, high contrast, an easier-to-read font, calm motion). Daily reminders can also send a verse each morning and a hadith each afternoon. **Qibla** finds your location by itself (device, then your saved city, then a city you type) and opens offline from its last known place. All of these save only on the device (and sync if you sign in); they appear in the “Daily worship” offline pack.

**Rituals and basics, word for word** — every prayer and ritual shows exactly what to say, in order: the Arabic with vowels, a transliteration, the meaning and the source (`src/lib/recitations.ts`; Quran passages are copied from the app's own data by `scripts/gen-recite-quran.mjs`). 26 of them are tied to a Bukhari or Muslim hadith and `npm run check:recitations` compares each, word for word, with the live Arabic hadith (needs the internet; run it after editing). The ones from Abu Dawud, al-Tirmidhi and the early scholars name their source in words and are not machine-checked: have a scholar review them.

**Tafsir study** (`/tafsir`) — pick any verse of the Quran and get: the verse with recitation; a plain-language explanation (simple / standard / deeper) written by AI *only from the verse and the commentaries* and clearly labelled; twelve classical and modern commentaries (Ibn Kathir, Ma‘arif al-Qur’an, Tazkirul Quran, Al-Muyassar, As-Sa‘di, Al-Wasit, Al-Baghawi, Al-Qurtubi, At-Tabari and Urdu sources); **connected verses** (the verses the scholar himself cites, read from Ibn Kathir and checked against the real length of each surah so a hadith page number is never mistaken for a verse, plus verses close in meaning); and a **Listen** button that reads the explanation or the commentary aloud (device voices, Arabic with an Arabic voice, pause/resume/speed).

**Sermons** (`/khutbah`) — 31 topics (everyday and occasions: Ramadan, Eid, Dhul Hijjah, Hijri new year, Ashura, Isra’ wal-Mi‘raj, rain prayer…) or a topic the imam writes. The opening praise, the verses and the hadith are copied from the app’s own Quran and Sahih al-Bukhari/Muslim data (a test checks every one); the AI only writes the explanation around them and may only point at the evidence it was given. Without an AI the app returns a sourced outline. Listen, read large from a screen, copy, download, print, save on the device. Labelled a draft the imam must review.

**Islamic books** (`/books`) — non-hadith classics. Inside the app only where the text is free to share: English translations from Project Gutenberg (public domain) and Arabic originals from Arabic Wikisource (CC BY-SA, credited): al-Ghazali, Ibn Tufayl, al-Hujwiri, Sa‘di, Rumi, at-Tahawi, Ibn Qudama. Pages, remembered place, **Listen**, and per-paragraph “Translate (AI)” / “Explain (AI)” (the server reads the paragraph itself, so it cannot be used as a free general chatbot). A further reading list of 18 great works links to search pages only; nothing is claimed about where a copy lives.

**Recite (Tarteel-style)** (`/recite`) — recite aloud and the app follows along word by word: correct words turn green, skipped
words amber, misread words red (with what it heard), and a memorisation mode hides words until you recite them. Uses the browser’s
speech recognition (Chrome/Edge) or typed text. The word-alignment engine tolerates speech-to-text spelling drift and is unit-tested
against real verses (skips, wrong words, merged/split words, long verses).

**Khatam planner** (`/goals`) — finish the Quran in N days: pages/day, ahead/behind, finish-date estimate, streak, per-juz progress.
Pages you stay on in the Mushaf view are logged automatically.

**Daily Deeds** (`/habits`) — nine deeds with streaks and a weekly chart; the five prayers and Quran reading fill in automatically.

**Islamic calendar** (`/calendar`) — Hijri month view with occasions (Ramadan, Eids, Arafah, Ashura, white days…), next-occasion
countdown and a Hijri→Gregorian converter. Offline (browser Umm al-Qura calendar), cross-checked against AlAdhan in tests.

**Hajj, Umrah & Seerah** (`/guides`) — step-by-step guides with duas, and a 15-event Seerah timeline; every cited verse/hadith is
verified against the text by a test.

**Create a reel** (`/reels/create`) — pick a verse, record yourself reciting over a designed 9:16 visual, and save/share the video.
Recorded entirely on-device (canvas + MediaRecorder); nothing is uploaded.

**Islamic Reels** (`/reels`) — a full-screen, swipe-up feed of ayat (with auto-playing recitation), short hadith, Names of Allah and
Quran words; topic feeds (patience, gratitude, mercy, hope, family…), like / save / share-as-image / ask-AI, auto-advance, endless.
Content comes only from the verified datasets — no user uploads, so nothing to moderate.

Reels also have: **stock nature video backgrounds** (Pexels; needs a free `PEXELS_API_KEY`, otherwise animated backgrounds), TikTok-style **word-by-word captions** that follow the recitation (an estimate from word length, not a transcript), a **comments panel** (saved on the device only), and a **daily Reels streak** (watch 5 reels a day; flame chip, best streak, goal toast).

**Learn** (`/learn`) — XP, levels and daily streaks across four courses: Arabic letters (28, with forms and sounds), the Quran’s most
common words (generated from the word-by-word data; words you pass go into spaced-repetition flashcards), tajweed basics, and
foundations (pillars, belief, wudu, prayer). Every Quran/hadith reference in the lessons is checked against the real text by a test.

**AI that doesn’t run out**
1. Several free providers in a chain (Gemini, Groq, Mistral, Cerebras, OpenRouter, Cloudflare, any OpenAI-compatible server incl. Ollama).
2. A provider that hits a quota/rate limit **rests** (honouring `Retry-After`) and the next one is used; bad keys rest longer.
3. Identical questions are answered from a cache (zero tokens); long chats are trimmed to a budget.
4. If every provider is busy or none is configured, the user still gets an answer **assembled from the retrieved verses and hadith**,
   clearly labelled “Sources only”.
5. Optional **on-device AI** (open-source model in the browser via WebGPU, `@mlc-ai/web-llm`): no server, no quota, private.
   One-time download (≈0.8–2 GB). Needs a WebGPU browser; small models are less capable than cloud models.

“Never runs out” is therefore a design goal with real fallbacks, not a promise that free cloud tiers are unlimited.

**Also** — prayer times (city/GPS, 12 methods, reminders while open), Ramadan suhoor/iftar countdown, Quran Identifier (speech → verse),
search by meaning, Hifz coach with recitation checking, flashcards (FSRS), quiz, games, 40+ stories from the Quran, a live **Library**, duas, 99 Names, Qibla,
Zakat with live prices, mosque finder, Ramadan tracker, dhikr, kids mode, backup/restore, installable PWA, optional Supabase sync.

## Free keys (all optional)

| Feature | Variable | Where |
|---|---|---|
| Cloud AI | `GEMINI_API_KEY` | https://aistudio.google.com |
| Cloud AI (more fallbacks) | `GROQ_API_KEY`, `MISTRAL_API_KEY`, `OPENROUTER_API_KEY`, `CEREBRAS_*`, Cloudflare | provider consoles |
| **Ollama** (local model or Ollama Cloud) | `OLLAMA_MODEL=llama3.1` (+ `OLLAMA_BASE_URL`, or `OLLAMA_API_KEY` for the cloud; `OLLAMA_FIRST=on` to prefer it) | [Ollama](https://ollama.com) |
| **OmniRoute** (AI gateway) | `OMNIROUTE_BASE_URL=https://your-host` + `OMNIROUTE_API_KEY` + `OMNIROUTE_MODEL` (model or combo names) | search “OmniRoute” |
| **Unlimited local AI server** | `CUSTOM_AI_BASE_URL=http://localhost:11434/v1` + `CUSTOM_AI_MODEL` | [Ollama](https://ollama.com) |
| Identify a verse from an audio clip | `GROQ_API_KEY` (Whisper) or `STT_*` | https://console.groq.com |
| Reels video backgrounds | `PEXELS_API_KEY` (free, 200 requests/hour; results are cached) | https://www.pexels.com/api/ |
| Accounts + sync | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | https://supabase.com — run `supabase/schema.sql` |

Free-tier limits and model names change often; every model name can be overridden by env var (see `.env.example`).

## Tests

```bash
npm run typecheck    # generate Next.js route types, then check TypeScript
npm test             # download missing datasets, then run the unit suites
npm run build && npm run test:full   # starts a fresh server + fake AI, runs the HTTP and headless-Edge browser suites
npm run test:full -- --browser-only  # rerun browser checks against the existing production build
npm run test:full -- --pages         # audit mobile accessibility and layout across all page templates
npm run test:full -- --mobile        # WebKit, Firefox and Edge layout and navigation checks
npm run test:full -- --touch         # iPhone and Pixel profiles with touch and offline checks
npm run test:full -- --reminders     # settings recovery, time zone changes and simulated closed-tab delivery
```

`test:full` uses ports 3100 and 4010, so it never disturbs a dev server. It needs Microsoft Edge (for the browser suite).

## How the AI stays grounded

For each question the server searches the bundled Quran and hadith (BM25 + a synonym list), passes the best matches to the model as
numbered SOURCES, and instructs it to cite only those. Sources are shown under each answer and link to the real verse/hadith.
This reduces — it does not eliminate — made-up references. The app tells users to verify and to ask a scholar for rulings.

## Deploying

Any Node host works (Vercel, Railway, a VPS). The build downloads `./data` (needs internet at build time) and the server reads it from
disk (`outputFileTracingIncludes` in `next.config.ts`). Set env vars on the host. The in-memory rate limiter, AI cool-downs and answer
cache are per-instance; use a shared store (e.g. Upstash Redis) if you run several instances.

## Stories & Library

- **Stories** (`/stories`) — 40+ stories told in the actual verses: the prophets, lessons from earlier nations, and the events of the Seerah (Badr, Uhud, the Trench, Hudaybiyyah…). Verse ranges are checked against the Quran data by `npm run test:stories`.
- **Library** (`/library`) — 150+ topics (prophets, companions, history, holy places, scholars, beliefs) plus a search across the whole open encyclopedia. Text is fetched **live from Wikipedia's public API** (no key needed), cached for a day, shown with a link back and its CC BY-SA 4.0 licence. Pictures appear for places only, never for pages that could depict prophets or companions. It is a general encyclopedia, not a fatwa — the page says so. `npm run check:library` verifies every title still resolves (needs internet).
- Hadith (9 collections, 8 languages) already comes live from the free hadith-api via jsDelivr; Quran text/translations/tafsir are bundled by `npm run data`.

## Great Muslims, quizzes & games

- **Great Muslims** (`/heritage`) — 46 short stories of rulers, defenders, women of influence, scientists, scholars, explorers and builders (Salahuddin, al-Khwarizmi, Fatima al-Fihri, Ibn Battuta, Mimar Sinan…), with key facts, a lesson, a timeline view, and a link to the full Library article. Dates are written as commonly cited ("c." = approximate). `npm run test:heritage` checks that no quiz clue gives away its answer.
- **Quiz** (`/quiz`) — pick a category (the Quran, Names of Allah, Prophets' stories, or any of the six history groups) or "Surprise me" for a random mix, as a shared **daily** quiz or a **random** round. After each answer you see why, and a link to read more.
- **Games** (`/games`) — Verse Builder, Surah Match, **Who am I?** (guess a historical figure from clues; fewer clues, more points) and **Timeline** (put four figures in birth order).
- **Lectures** (`/lectures`) — newest talks from the YouTube channels you list in `LECTURE_CHANNELS` (public RSS feeds, no key; privacy-enhanced player, loads only on tap). The app does not choose teachers for you.
- **Ayah and hadith of the day** walk through the whole pool without repeating (the ayah previously cycled through only ~80 verses a year), and follow the reader's own date.

## Works offline, calculates on the device

- **Offline Quran:** Settings → Offline saves all 114 surahs (with your translation) and the app files they need (~5 MB). A service worker then serves them with no connection, shows a friendly offline page for anything not saved, and keeps visited pages. Tested by cutting the network for both the page and the service worker (`tests/e2e.mjs`, "works offline").
- **Prayer times on the device:** when you share your location, times are calculated locally with the open-source `adhan` library — instant and offline, no waiting for a web service. They match the AlAdhan service to within 2 minutes for nine cities and eight methods (`npm run test:prayercalc`). A typed city still uses AlAdhan because it knows that city's time zone; methods the library doesn't cover fall back to it too.
- **Recitation tests:** the browser suite plays a generated 6-second clip, so the word-by-word caption highlight and auto-advance in Reels are verified for real.
- `npm run hydration` loads every page as a first-time and a returning visitor and lists any JavaScript errors (hydration mismatches included); the browser suite also fails on any JavaScript error.

## Reminders, offline recitation, typed cities

- **Prayer reminders when the app is closed** (Web Push, free): switch on "Remind me even when the app is closed" on the Prayer page, choose the prayers and how early (0–30 min), press "Send a test reminder". A scheduler (`.github/workflows/prayer-reminders.yml`, or cron-job.org) calls `/api/push/dispatch` every few minutes; the server works out whose prayer has just arrived (same on-device maths) and sends an encrypted push, once per prayer per day. Stored per device: the browser's push address, a ~100 m position, time zone, method and choices — no name or email. Only real browser push services are accepted as addresses (no open proxy). Needs the free Upstash Redis and VAPID keys (`npm run vapid`). Timing is within a few minutes, not to the second. Tested end to end with a fake push service (`tests/api.test.mjs`, `tests/push.test.mts`); the real browser push services themselves could not be reached from the test environment.
- **Offline recitation:** Settings → Offline → "Recitation without internet" saves a surah's audio per reciter (size shown first). The service worker answers audio and byte-range requests from the saved files, so it plays and seeks with no connection.
- **Typed cities:** the first lookup of a city also stores its position and time zone (position from OpenStreetMap, accepted only if our own calculation matches AlAdhan's times to within 3 minutes), so from then on that city's times are calculated on the device, on that city's own clock — including "next prayer".

## Going live

- **`DEPLOY.md`** — step-by-step: GitHub, Vercel, the free services to create (AI keys, Upstash Redis for shared rate limits, Pexels, Supabase, uptime monitor, error webhook) and a pre-launch checklist.
- **`SECURITY.md`** — what protects the app and its known limits. **Privacy, Terms and Sources & credits** pages are in the app (`/legal/*`); set `NEXT_PUBLIC_OPERATOR_NAME` and `NEXT_PUBLIC_CONTACT_EMAIL` and have the wording checked for your country.
- **CI** (`.github/workflows/ci.yml`) runs lint, types, all unit tests, `npm audit` and a production build on every push. Dependabot proposes weekly updates.
- **Monitoring**: `/api/health` for uptime checks; browser crashes are reported anonymously to `/api/client-error` (server log + optional `ERROR_WEBHOOK_URL`).
- **AI that keeps going**: 10+ independent free quotas (Gemini ×2 models, Groq ×2, Mistral ×2, GitHub Models, SambaNova, NVIDIA, Hugging Face, OpenRouter ×3, Cloudflare, local Ollama, optional keyless Pollinations), each resting separately when rate-limited; near-identical questions share a cached answer; optional `AI_DAILY_CALLS` cap; and a sources-only answer when every provider is busy.
- **Quality tools**: `npm run perf` (mobile-throttled load timings), `npm run a11y` (axe-core accessibility audit, light + dark, 24 pages), `npm run icons`, `npm run check:library`.

## Security

Strict response headers on every page (Content-Security-Policy limiting scripts, media, images, connections and frames to the sites the app really uses; HSTS; `X-Frame-Options: DENY`; `nosniff`; a Permissions-Policy that allows only location/microphone/camera/compass for this site). API keys stay on the server. Every API validates its input and is rate limited. `npm audit --omit=dev` reports 0 vulnerabilities (the build-only `shadcn` CLI is a dev dependency). Not done: a professional penetration test, and accounts/sync are only as secure as your Supabase row-level-security setup.

## Deliberately not built (and why)

- **An Islamic news feed.** No free, reliably licensed news API was verified; the Library stays current via Wikipedia instead.

- **A social network / user-uploaded video.** Reels are generated from verified sources and creation is local. A public feed with uploads needs
  a backend, storage, and real moderation — worth doing only with a team and policies in place.
- **Adhan audio.** Reminders are notifications; no adhan recording is bundled because a recording needs a licence you should choose yourself.
- **Halal-food scanner.** Ingredient rulings are contested and a wrong “halal” verdict is serious; this needs a vetted data source and scholar review.
- **Per-page mushaf glyph fonts** (the exact printed layout). The Mushaf view follows the standard 604-page pagination in a typographic layout.

## Known limits

- AI explanations, sermon drafts and book translations can contain mistakes; each is labelled, and the sermon draft must be reviewed by the imam. A scholar should review the topic points in the sermon library.
- Books inside the app are limited to texts that are free to share; Wikisource Arabic text depends on volunteers’ typing and its pages may change.
- Menus are English; Quran translations, hadith and AI answers follow the chosen language.
- Prayer reminders fire only while the app is open (true background push needs a push server).
- Speech features use the browser’s recognition (Chrome/Edge). Matching is approximate; confirm in the mushaf.
- Reels audio autoplay needs one tap first (a browser rule). Reels are generated, not user-uploaded.
- The Mushaf view uses a typographic layout of the standard 604-page pagination, not the per-page glyph fonts of a printed mushaf.
- On-device AI could not be exercised end-to-end in the automated tests (needs a GPU); the surrounding plumbing is tested.
- Cloud sync uses newest-write-wins per item and has only been unit-tested (no live Supabase in the tests).
- Mosque data is community-mapped (OpenStreetMap); public map servers are sometimes busy, so the app falls back automatically.

## Sources & licences

Quran text/translations/tafsir/tajweed/word-by-word: Quran.Foundation API · Books: Project Gutenberg (public domain), Arabic Wikisource (CC BY-SA 4.0) · Audio: EveryAyah, Quran.com CDN · Prayer times & Names: AlAdhan ·
Hadith: fawazahmed0/hadith-api · Duas: fitrahive/dua-dhikr · Maps: © OpenStreetMap contributors (ODbL) · Prices: gold-api.com,
ExchangeRate-API · Spaced repetition: ts-fsrs · Typeface: Amiri Quran (SIL OFL) · On-device AI: @mlc-ai/web-llm (Apache-2.0).
Translations keep their translators’ copyright, which is why `./data` is generated locally rather than committed.

- **Sleep timer** (🌙 in the audio player): stop recitation after 5–60 minutes with a gentle 4-second fade. Tested in the browser with a shortened clock.
- **Sunnah reminders** (same push system, optional checkboxes): morning adhkar (Fajr + 30 min), evening adhkar (Asr + 30 min), Friday Surat al-Kahf, Monday/Thursday fasting (evening before), white days 13–15 (evening before). Hijri days use the Umm al-Qura calculation, so a moon-sighting day can differ by one.

## Copyright and licence

© 2026 Abdulai Bah. All rights reserved. This is proprietary software: the code, design and original content may not be copied, modified, redistributed or reused without written permission (see [LICENSE](LICENSE)). Third-party content (Quran text and translations, hadith, Wikipedia text, OpenStreetMap data, videos, open-source libraries) stays under its own terms — see the in-app "Sources & credits" page.

## Control room and autopilot

- **`/admin`** is a private page for the owner (sign in with `ADMIN_KEY`). It shows live health of the app and every outside service it depends on, which AI providers are answering (and how fast), usage counts (no personal data), page errors reported by visitors, a log of what the autopilot noticed and did, the setup checklist, and — once accounts are on — the list of accounts with a delete button. Buttons: run the checks now, look up the current AI model names, clear AI cool-downs, send a test alert.
- **The autopilot** (`.github/workflows/watchdog.yml` → `POST /api/cron/watchdog`, every ~10 minutes) *checks* the app, the shared store, the AI, the hadith/prayer/audio/map services and accounts; *notices* a problem only after two bad looks in a row; *fixes* what it can (finds the AI model names that exist today when a provider retires one, tidies expired reminder devices); and *alerts* you once per problem and once on recovery — as a phone notification (press “Get alerts on this device” in the control room), an optional chat webhook (`ALERT_WEBHOOK_URL`), and, if something important stays down, by failing the GitHub job, which makes GitHub email you.
- The AI chain also **adapts by itself**: a provider that keeps failing or is very slow is moved behind the ones that work, and a slow one is backed up by the next after 3.5 seconds.
- **Accounts**: `node scripts/setup-supabase.mjs https://your-site` (with `SUPABASE_ACCESS_TOKEN` and `VERCEL_TOKEN`) creates the free Supabase project, loads the schema, sets sign-in options and saves the keys to Vercel.

## Fake e-mails on sign-up

The sign-up form refuses broken addresses, throw-away services and placeholders, and checks that the domain can receive mail (`/api/account/check-email`). That is only a filter. To make sure the person owns the address, switch on **Confirm email** in Supabase (Authentication → Sign In / Providers → Email) and connect your own mail sender (Authentication → SMTP Settings; Supabase's built-in sender allows only a couple of e-mails an hour). The app already shows "we sent a confirmation link" and a clear message when someone signs in before confirming.

## The timers (important)

Prayer reminders and the health checks need something to call the app on a schedule. GitHub's own timer is **not** enough on a private repository: the free plan gives 2,000 Actions minutes a month and a run every 5 minutes would use about 8,600. So:

- **Main clock: cron-job.org (free).** Make two cron jobs, each sending a **POST** with the header `Authorization: Bearer <CRON_SECRET>`: `https://<your-site>/api/push/dispatch` every 5 minutes, and `https://<your-site>/api/cron/watchdog` every 10 minutes.
- **Backup:** the two GitHub workflows still run, hourly and every 3 hours.
- **Extra backup:** any phone with reminders switched on and the app open also nudges the server (`/api/push/tick`, at most once every 3 minutes).
- **One timer is enough.** Each call to `/api/push/dispatch` also starts the health checks if they have not run for 9 minutes (after the reply is sent), so the second cron-job.org job (`/api/cron/watchdog`) is optional.
- **Changing the secret without a gap.** The app accepts two secrets at once: `CRON_SECRET` and `CRON_SECRET_NEXT`. Run `npm run secret` (it copies a new strong secret to your clipboard and never prints it), add it in Vercel as `CRON_SECRET_NEXT`, redeploy, change the Authorization header in cron-job.org to `Bearer <new secret>`, then in Vercel set `CRON_SECRET` to the new value and delete `CRON_SECRET_NEXT`, and update the GitHub secret `CRON_SECRET`.

## When something does not work for a user

- **Notifications:** the Prayer page has a **“Not getting notifications?”** checkup (`NotificationCheckup`, rules in `lib/push-check.ts`). It checks the phone (permission, Home Screen app on iPhone, subscription) and the server (does it know this device, is the timer running), says what to do, can sign the device up again in one tap, and can send a test.
- **Sign-up e-mails:** if the confirmation e-mail cannot be sent, the sign-up form tells the person plainly, offers “Continue without an account”, and reports it (a count only) so the control room shows “People can sign up” as a to-do and sends you one phone alert every 6 hours. The control room also has **Test e-mail sending**, which sends one password-reset e-mail to an existing account and shows Supabase’s own error if the mail setup is wrong.

## The Academy (courses)

`/learn` is a small learning platform: structured courses with lessons, quizzes, progress, a streak, and a printable certificate of completion when every lesson is passed. For children: **My First Arabic Words** and **My Islam**. For students and everyone: **Arabic for Beginners** (pronouns, sentences, “the”, gender, plurals, roots, verbs, possession), **The Life of the Prophet ﷺ**, **Understanding the Quran**, plus the Arabic letters, Quran words, tajweed and foundations courses. Content lives in `src/lib/academy-content.ts` (add a course there and in `ACADEMY_PATHS`); `tests/academy.test.mts` checks that every quiz is answerable, the Arabic has its vowels, and facts like “114 surahs, 6,236 verses” match the app’s own Quran data. All lessons are saved by the “Learn and practise” offline pack. The lessons are written by hand for this app: have a teacher review them before you promote the courses, especially the Arabic grammar and the Seerah dates.

## Search engines (SEO)

Every page tells search engines what it is, in the HTML the server sends (before any JavaScript runs):

- **Own title, description and canonical address for every page**, from one table: `src/lib/seo.ts`. Edit the words there, then run `npm run gen:seo` (it writes a small `layout.tsx` beside each page). Surah, story, person, course, lesson, tafsir, book and Mushaf-page titles are built from their own data. `npm run test:seo` checks that every real page has an entry, that titles and descriptions are the right length and unique, and that the sitemap lists every page.
- **Social previews**: Open Graph and Twitter tags on every page, with a shared preview picture.
- **Structured data (schema.org JSON-LD)**: WebSite with site search, Organization, WebApplication (free), FAQ (a visible FAQ on the home page), BreadcrumbList on inner pages, Course for each course, Article for stories, Book for books, Person for people. Test any page at https://search.google.com/test/rich-results
- **The text is in the page itself**: all 114 surahs are built ahead of time with their Arabic and English verses in the HTML (search engines and slow connections see the verses at once, without waiting for a download).
- **Sitemap** (`/sitemap.xml`) with dates, change frequency and priority for over 250 pages, **robots.txt**, a plain-text guide for AI assistants (`/llms.txt`), and `/.well-known/security.txt`.
- **Real 404s** for pages that do not exist (for example a surah 999), so search engines do not index empty pages.

What only you can do (a few minutes, once):

1. **Google Search Console** (free): add the site, copy the verification code Google shows (the part inside `content="…"` of the meta tag option), set it in Vercel as `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, redeploy, press Verify, then submit `https://<your-site>/sitemap.xml`.
2. **Bing Webmaster Tools** (free; it also feeds DuckDuckGo and several AI search tools): you can import the site straight from Search Console. Or set `NEXT_PUBLIC_BING_SITE_VERIFICATION`.
3. **IndexNow** (Bing, Yandex, Seznam; finds new pages in minutes): choose a key, set `INDEXNOW_KEY` in Vercel, redeploy, then run `INDEXNOW_KEY=<key> SITE=https://<your-site> npm run indexnow` after big changes.
4. Make sure `NEXT_PUBLIC_SITE_URL` is your real `https://` address (the sitemap, canonical addresses and structured data all use it).
5. Check speed and quality any time with `npm run lighthouse`.
