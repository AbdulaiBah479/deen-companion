import Link from 'next/link'

const rows: [string, string, string][] = [
  ['Quran text, translations, chapter data, word-by-word, tajweed, tafsir', 'Quran.Foundation (api.quran.com)', 'Free for non-commercial use; each translation and tafsir stays the work of its authors and publishers — shown with its name where displayed.'],
  ['Quran recitation audio', 'EveryAyah (25 reciters) and Quran.com audio', 'Streamed from their servers, not stored here. Credit to the reciters.'],
  ['Hadith (Bukhari, Muslim, Abu Dawud, Tirmidhi, Nasa’i, Ibn Majah, Malik, Nawawi, Qudsi)', 'github.com/fawazahmed0/hadith-api via jsDelivr', 'Open data; the hadith belong to their compilers, translations to their translators.'],
  ['Prayer times and Hijri conversion', 'AlAdhan API (Islamic Network)', 'Free API; the Hijri calendar is also computed on your device (Umm al-Qura).'],
  ['Mosques, maps, city names', '© OpenStreetMap contributors (Overpass, Nominatim)', 'Open Database Licence (ODbL).'],
  ['Library articles (prophets, companions, history, places, scholars, beliefs)', 'Wikipedia, text shared under CC BY-SA 4.0', 'Each article links back to its source page. Encyclopedic summaries written by volunteers, not scholarly rulings.'],
  ['Reels background videos', 'Pexels', 'Free to use under the Pexels licence; videographer credited on each reel.'],
  ['Lecture videos', 'YouTube channels chosen by the operator', 'Played from YouTube’s privacy-enhanced player; the videos belong to their creators.'],
  ['Metal prices and currency rates (Zakat)', 'gold-api.com, open.er-api.com', 'Free public APIs; indicative prices only.'],
  ['AI answers', 'See Privacy for information about external AI providers.', 'Answers are generated from the Quran and hadith passages shown beside them. They can be wrong.'],
  ['Adhan recordings', 'Aaqib Azeez (CC BY-SA 4.0), Andrewler (CC BY-SA 4.0) and Adam-synagda (CC0), from Wikimedia Commons', 'Recordings are used under their licences; the two CC BY-SA recordings stay under CC BY-SA 4.0. Source pages are linked in the Prayer page.'],
  ['Books: English translations', 'Project Gutenberg (public domain)', 'Translators are named on each book. Arabic originals: Arabic Wikisource volunteers, CC BY-SA 4.0, with a link to the source on every page.'],
  ['Stories of the Quran, Great Muslims, quizzes, games, guides', 'Written for this app', 'Short summaries for learning; dates as commonly cited. Not a substitute for scholarly review.'],
]

const CREDITS: [string, string, string][] = [
  ['Quran text, translations, tafsir, tajweed, word-by-word', 'Quran.Foundation (api.quran.com)', 'https://quran.foundation'],
  ['Quran recitation audio', 'EveryAyah.com', 'https://everyayah.com'],
  ['Prayer times, Hijri date, 99 Names', 'AlAdhan API', 'https://aladhan.com'],
  ['Hadith collections', 'fawazahmed0/hadith-api (GitHub)', 'https://github.com/fawazahmed0/hadith-api'],
  ['Duas & adhkar', 'fitrahive/dua-dhikr (GitHub)', 'https://github.com/fitrahive/dua-dhikr'],
  ['Mosque map data', '© OpenStreetMap contributors (ODbL)', 'https://www.openstreetmap.org/copyright'],
  ['Gold & silver prices', 'gold-api.com', 'https://gold-api.com'],
  ['Currency rates', 'ExchangeRate-API (open access)', 'https://www.exchangerate-api.com'],
  ['Spaced repetition', 'ts-fsrs / FSRS algorithm', 'https://github.com/open-spaced-repetition/ts-fsrs'],
]

export default function CreditsPage() {
  return (
    <article className="space-y-4 text-gray-800">
      <h1 className="text-2xl font-black text-[#0F766E]">Sources &amp; credits</h1>
      <p className="text-gray-600">Deen Companion is built on the generosity of open projects and volunteers. Thank you to all of them.</p>
      <ul className="space-y-3">
        {rows.map(([what, who, licence]) => (
          <li key={what} className="bg-white border border-gray-200 rounded-xl p-4">
            <p className="font-semibold">{what}</p>
            <p className="text-sm text-gray-700">{who}</p>
            <p className="text-xs text-gray-500 mt-1">{licence}</p>
          </li>
        ))}
      </ul>
      <details className="rounded-2xl border border-gray-200 bg-white p-4">
        <summary className="font-semibold cursor-pointer">Software and data acknowledgements</summary>
        <ul className="my-4 space-y-3 text-sm">
          {CREDITS.map(([what, who, href]) => (
            <li key={href}>{what} · <a href={href} target="_blank" rel="noopener noreferrer" className="underline text-[#0F766E]">{who}</a></li>
          ))}
        </ul>
        <p className="text-sm text-gray-500">
        Software: Next.js, React, Tailwind CSS, ts-fsrs (spaced repetition), web-llm (on-device AI) and other open-source libraries under their own licences.
        </p>
      </details>
      <p className="text-sm text-gray-500">
        © 2027 Abdulai Bah. All rights reserved. The Deen Companion code, design and original written content may not be copied or reused without written permission. The third-party material listed above stays under its own terms.
      </p>
      <p className="text-sm text-gray-500">
        See also <Link href="/legal/privacy" className="underline">privacy</Link> and <Link href="/legal/terms" className="underline">terms</Link>.
      </p>
    </article>
  )
}
