# Deen Companion local launch review

## 1 January 2027 Android beta

**Private trial only.** See [the beta plan](BETA-PLAN.md) for release gates and test instructions. The December notes below describe the earlier browser-only trial.

- On the Samsung A17, Android restored five exact prayer alarms and one daily reminder after restart and unlock without opening the app. The first check was too early. All six reappeared on a later check. This was observed on 0.3.3. Both subsequent updates preserved all six entries.
- On 0.3.4 the four tabs opened. Eleven feature destinations showed the expected screen markers. Learn and Quiz needed a longer wait. This checks navigation only. On 0.3.5 Android reported target SDK 36 and Back returned from Alarms to the dashboard.
- Local checks passed for 1,087 unit assertions, 138 mobile views, 73 browser and header checks, 14 simulated touch scenarios and 200 prayer-time comparisons. The production build, lint and dependency audit passed. The audit reflects the installed dependencies at the time of the run.
- The full Edge run passed 539 of 542 checks. Updated the reminder success assertion and added accessible passage names to Listen buttons. The affected groups then passed all 67 checks with zero JavaScript errors. The verse-repeat exercise stalled once during that rerun and passed on retry. The revised offline-cache assertion, local API and security tests passed. Sixteen targeted views passed after the rebuild.
- The updated Settings page passed export, excluded-data, malformed-version, restore and simulated Android handoff checks in a disposable local profile. The online Android app loads the hosted website. Verify the matching Settings page and native picker together before release.
- Bundletool validated the unsigned bundle. The APK uses the private trial certificate. No Play release signing or production deployment was performed.

## Historical web review

22 December 2026 · Windows · Node 24.20.0 · base commit `632039b` plus local changes

**Ready for a private device trial. Public launch remains unverified.** The production build ran locally. The integration tests used mock services. No deployment or live account changes were made.

| Check | Result |
| --- | --- |
| Production build | Passed. The first build needed network access for Google Fonts. |
| TypeScript and ESLint | Passed |
| Unit tests | All 47 suites passed with 1,085 passing assertions |
| Phone layout and accessibility | All 138 views passed the full audit. After limiting the location dialog to relevant screens, 22 targeted views passed again. |
| Data readiness | The local health endpoint returned 200. A regression test confirmed that an Arabic-only download fails readiness. This tests file presence and minimum size. Content accuracy needs separate review. |
| Local API and security tests | Passed against the integration server |
| Edge browser tests | All 16 groups passed across earlier runs. On the latest build, groups 1, 4, 6, 10 and 14 passed 152 checks with no retries. After strengthening five assertions, groups 9 and 10 passed 28 and 29 checks respectively across separate runs. A single uninterrupted full run remains outstanding. |
| Library | 232 of 247 titles resolved initially. All 15 remaining titles resolved on a targeted retry. |
| Production dependency audit | npm reported zero known vulnerabilities at the time of testing |

## Prayer reminder verification

The local mock provider rejected a delivery with HTTP 503. Two simultaneous scheduler calls then produced one accepted retry. The browser tests covered restoring settings after a failed save, changing cities and time zones, retrying failed removal, and showing a simulated notification with every Deen tab closed. Edge remained running. The targeted browser group passed 34 checks with no JavaScript errors.

For release, configure the push keys and subscription store, verify the primary timer and check real delivery with a phone locked. Use a short lead time and verify the notification arrives once. Test again after changing cities and after turning reminders off. The hourly GitHub backup cannot cover the six-minute delivery window on its own. Full Adhan playback requires the Prayer page to stay open.

## Mobile coverage

The local cross-browser run passed 63 page checks across WebKit with an iPhone 14 profile, Chromium with a Pixel 7 profile and phone-sized Firefox. The landing header passed ten additional checks from 320 to 412 pixels. Six touch scenarios passed on each of the WebKit and Chromium profiles, including offline Dhikr, bookmarks, rotation, prayer countdown and navigation.

The expanded touch run passed all seven functional scenarios on both profiles, including offline chapter reload and location removal. WebKit also reported intermittent access-control errors for background requests during reloads, including service worker and route requests. The WebKit run therefore remains flagged. Verify this in Safari on a physical iPhone.

## Physical Android trial

Samsung Galaxy A17, Android 17, Chrome over USB. The dashboard, Quran list, Arabic verses and English translation rendered. The recitation player advanced between verses. One-time approximate location produced a prayer countdown, Qibla bearing and live compass instructions. Alignment and prayer-time accuracy were not independently verified. The app confirmed removal of the saved place and disabled automatic updates.

With the app server disconnected, the Dhikr counter persisted after reopening. Al-Fatihah initially showed the offline fallback after opening it from the list. After aligning the offline cache names and saving the chapter document on client navigation, the same test displayed Arabic and English offline. This does not verify offline audio or the entire Quran download.

The install prompt appeared. Installation was declined for this trial. The local push endpoint reported that delivery was unconfigured. Real background notifications, locked-screen audio and iPhone hardware testing are still open.

The page audit uses Edge at 360 × 800 with separate light and dark sessions. It discovers all 69 user-facing page templates from the production build and samples one URL per dynamic template. It checks initial rendering, overflow, browser exceptions, hydration errors and automated WCAG 2.1 A/AA rules. It does not exercise every content item, modal, permission state or assistive technology.

The fixes cover the Dhikr counter, Reels comment count and selected topic, Quran page navigation, Ruqyah playback labels, keyboard scrolling in Tafsir, the landing footer and dark-mode contrast in Books, Donate, Khutbah and Qada.

## Before inviting testers

1. Repeat the full browser run and investigate recurring stalls in groups 4, 10 and 14. Check city lookup, English and Arabic books, and notification delivery on slow connections. The simulated push test cannot establish reliable background delivery on a real device.
2. On Android and iPhone, install the app, deny and then allow location, compare local prayer times, close the app and verify delivery of a scheduled reminder. Check audio with a locked screen and test downloaded content in airplane mode.
3. Verify the intended deployment has a public site URL, operator name and contact email. Confirm the sitemap and share links use that URL and the privacy and terms pages show the correct contact.
4. Verify configured accounts, sync, email, AI, speech, push scheduling and monitoring on a private deployment. For accounts, confirm two test users can each access only their own data. Keep credentials outside the repository.
5. Complete the content review, rights checks and private beta in [DEPLOY.md](DEPLOY.md) before a public announcement.

## Repeat the local checks

Run from the Deen directory with Microsoft Edge installed. The first test run downloads missing datasets. The integration server uses ports 3100 and 4010.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run lighthouse -- --local
npm.cmd run test:full -- --pages
npm.cmd run test:full -- --mobile
npm.cmd run test:full -- --touch
npm.cmd run test:full -- --reminders
npm.cmd run test:full
npm.cmd run check:library
```

To repeat the reminder group with the existing production build, run the following in a fresh PowerShell session.

```powershell
$env:E2E_CHUNKS = '14'
npm.cmd run test:full -- --browser-only
Remove-Item Env:E2E_CHUNKS
```

## Local account review

Edge passed signup submission, rejected login, password recovery, password confirmation, account switching and per-user sync reads and writes with simulated Supabase responses. The sync unit suite also covers restoration of offline changes and rollback on storage errors.

Guest data, including older progress with no recorded owner, remains separate. Sign out to return to guest progress. Inactive profiles remain in browser storage without encryption. Anyone with access to the browser profile may be able to inspect them.

Before enabling accounts, allow the app origin with /dashboard and /login?reset=1 as confirmation and recovery destinations in Supabase. Open recovery links in the requesting browser. Verify real mail delivery, expired links, account deletion and database row-level security using two authorized test accounts.

To repeat the browser check, build locally with NEXT_PUBLIC_SUPABASE_URL set to http://127.0.0.1:54321 and NEXT_PUBLIC_SUPABASE_ANON_KEY set to test-only-anon. Run node tests/accounts-local.mjs with Edge installed. Remove both test overrides and rebuild before using the regular app.

## Offline and reconnect review

The local production build passed browser group 13 in headless Edge (52 checks, zero reported JavaScript errors). All 114 surah pages and texts were cached. The disconnected browser opened surahs 108 and 36, calculated prayer times, retained a Dhikr tap through reload and reconnect, opened worship resources, played and sought through generated audio, and removed downloads after reconnecting. Login callbacks bypassed the cache. Separate tests covered translation removal, server errors and retrying a failed write against mock account storage.

These checks simulate outages. Recheck saved content after a browser restart on physical Android and iPhone devices before promising offline availability.

## Mobile performance and release checks

Lighthouse ran against the local production build in headless Edge with mobile simulation. Each page scored 100 for automated accessibility, best practices and SEO. Scores are lab samples and can vary across runs.

| Page | Performance | Largest contentful paint |
| --- | ---: | ---: |
| Home | 96 | 1.1 s |
| Al-Fatihah | 96 | 1.1 s |
| Prayer | 90 | 3.4 s |
| Companion | 98 | 1.1 s |

The first reader run scored 87 with a 3.5 s largest contentful paint. The location prompt appeared on top of the verses. It now appears only on Dashboard, Prayer, Qibla and Mosques. Prayer is the slowest of the four pages and warrants a follow-up on real mobile networks.

The approved public email is stored in the ignored local environment file. Set NEXT_PUBLIC_CONTACT_EMAIL again for deployment. The public URL and operator name remain unconfirmed. Automated audits do not cover manual screen reader testing or production services.

## USB phone reminder trial

Use Node 24 with a production build and NEXT_PUBLIC_CONTACT_EMAIL in the ignored .env.local file. Close any previous test server on port 3195 before starting. From the Deen directory run the following commands.

```powershell
adb reverse tcp:3195 tcp:3195
node --import ./tests/register-ts.mjs --experimental-strip-types --no-warnings scripts/phone-reminders.mjs
```

Open http://localhost:3195/prayer in Android Chrome. Select the city and check the displayed prayer times. Enable background reminders and allow notifications. Send a test reminder and check the lock screen. For the full adhan, enable the separate foreground switch and keep the app visible. Test playback with media volume up.

The trial runs on loopback only and checks due times every 30 seconds. The computer must stay awake and online. A restart loses subscriptions, so reopen Prayer and confirm the phone registers again. The VAPID key pair stays in the ignored .env.phone.local file. Keep that file private. Stop the runner with Ctrl+C and remove only this USB mapping with adb reverse --remove tcp:3195. The memory store supports this phone test only. Public release still needs persistent storage and an always-on scheduler.

A separate browser check with node tests/foreground-adhan.mjs confirmed scheduled Dhuhr playback and the Stop control on the Quran page after navigating away from Prayer. The reminder integration suite passed simulated closed-tab delivery and settings recovery. These checks do not verify Android lock-screen sound.

### A17 background delivery check, 23 December 2026

With the local USB server running, the phone registered its subscription and the provider accepted a single requested test at 13:58:54 GMT. Android showed a matching prayer-test notification record when checked at 13:59:02. The notification stream was unmuted. This verifies transport to Android only. Check visible presentation, sound and Chrome warnings separately. A native full-length locked-screen adhan was not tested.

For an authorized one-time diagnostic only, append --test-once to the phone trial command before opening Prayer. It schedules one test 45 seconds after registration within the initial three minutes, only with a single registered device. Manual tests have a one-minute cooldown. The scheduler's routine sent count excludes manual tests.
