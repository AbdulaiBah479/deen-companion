import Link from 'next/link'
import gifts from '@/lib/giving-links.json'

export default function CharityGifts() {
  return (
    <section aria-labelledby="direct-gifts" className="space-y-3" data-testid="direct-gifts">
      <h2 id="direct-gifts" className="text-xl font-bold text-[#0F766E]">Give directly to charity</h2>
      <p className="text-sm text-gray-600">Each link opens a charity or its payment provider. Check the recipient, currency and frequency there. Deen receives no share and never sees your payment details.</p>
      {gifts.map(gift => (
        <article key={gift.title} className="rounded-2xl border border-gray-200 bg-white p-4 space-y-2">
          <p className="text-xs font-semibold text-[#0F766E]">{gift.category}</p>
          <h3 className="font-bold text-lg">{gift.title}</h3>
          <p className="text-sm text-gray-600">{gift.detail}</p>
          <a className="inline-block py-2 text-sm text-[#0F766E] underline" href={gift.source} target="_blank" rel="noopener noreferrer">About {gift.title} ↗</a>
          <div className="flex flex-wrap gap-2">
            {gift.actions.map(({ label, url }) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer" aria-label={label + ' through ' + gift.title}
                className="flex-1 min-w-28 text-center rounded-xl bg-[#0F766E] text-white py-3 px-2 font-semibold text-sm">{label} ↗</a>
            ))}
          </div>
          <p className="text-xs text-gray-600 break-all">{new URL(gift.actions[0].url).hostname}</p>
        </article>
      ))}
      <Link className="block py-3 text-center font-semibold text-[#0F766E] underline" href="/zakat#causes">Explore more causes and zakat guidance</Link>
    </section>
  )
}
