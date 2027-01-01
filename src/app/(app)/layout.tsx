import { Suspense } from 'react'
import { AlarmProvider } from '@/components/PrayerAlarms'
import { BrowserOnly } from '@/components/DeviceTools'
import AppNav from '@/components/AppNav'
import InstallBanner from '@/components/InstallApp'
import LocationPrompt from '@/components/LocationPrompt'
import MiniPlayer from '@/components/MiniPlayer'
import PushTick from '@/components/PushTick'
import AudioProvider from '@/lib/audio'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AudioProvider>
      <AlarmProvider>
      <a href="#main" className="skip-link">Skip to the content</a>
      <Suspense fallback={<div className="h-14 bg-white border-b border-gray-200" />}>
        <AppNav />
      </Suspense>
      <main id="main" tabIndex={-1} className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 pb-36 md:pb-24 outline-none">
        <BrowserOnly><InstallBanner /></BrowserOnly>
        {children}
      </main>
      <Suspense fallback={null}>
        <LocationPrompt />
      </Suspense>
      <BrowserOnly><PushTick /></BrowserOnly>
      <Suspense fallback={null}>
        <MiniPlayer />
      </Suspense>
      </AlarmProvider>
    </AudioProvider>
  )
}
