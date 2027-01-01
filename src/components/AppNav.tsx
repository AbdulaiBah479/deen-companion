'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ReminderBell } from '@/components/DeviceTools'
import ToolIcon from './ToolIcon'
import QuickFind from '@/components/QuickFind'

const LINKS = [
  { href: '/dashboard', label: 'Home' },
  { href: '/quran', label: 'Quran' },
  { href: '/prayer', label: 'Prayer' },
  { href: '/learn', label: 'Learn' },
  { href: '/more', label: 'More' },
]

export default function AppNav() {
  const pathname = usePathname()
  const isActive = (href: string) =>
    href === '/more'
      ? !LINKS.slice(0, -1).some(({ href: path }) => pathname === path || pathname.startsWith(path + '/'))
      : pathname === href || pathname.startsWith(href + '/')

  return (
    <>
      <header data-deen-navigation="unified" className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <Link href="/dashboard" prefetch={false} className="font-black text-base sm:text-lg flex items-center gap-1">
          <span aria-hidden="true" className="text-gold">☪</span>
          <span className="text-[#0F766E]">Deen</span>
          <span className="text-gold">Companion</span>
        </Link>
        <div className="flex items-center gap-1">
        <nav className="hidden lg:flex gap-1" aria-label="Main">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? 'page' : undefined}
              className={`px-3 py-2 rounded-lg text-sm font-semibold ${
                isActive(l.href) ? 'bg-[#0F766E] text-white' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        {pathname === '/dashboard' && <ReminderBell />}
        <QuickFind />
        </div>
      </header>

      <nav aria-label="Main" className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 grid grid-cols-5 z-40 pb-[env(safe-area-inset-bottom)]">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isActive(l.href) ? 'page' : undefined}
            className={`flex flex-col items-center justify-center min-h-[62px] py-1 gap-0.5 text-xs active:scale-95 font-semibold ${
              isActive(l.href) ? 'text-[#0F766E]' : 'text-gray-500'
            }`}
          >
            <span className={`rounded-full px-4 py-1 ${isActive(l.href) ? 'bg-[#E0F2EB] text-[#075E54]' : ''}`}><ToolIcon href={l.href} /></span>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  )
}
