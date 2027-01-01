'use client'

import Link from 'next/link'
import { useSyncExternalStore, type ReactNode } from 'react'

type Tool = 'alarms' | 'reminders'
declare global {
  interface Window { deenOpenTool?: (tool: Tool) => void }
}

function subscribe(update: () => void) {
  window.addEventListener('deen:tools-ready', update)
  return () => window.removeEventListener('deen:tools-ready', update)
}

export function useDeviceTools() {
  return useSyncExternalStore(subscribe, () => typeof window.deenOpenTool === 'function', () => false)
}

export function ReminderBell() {
  const device = useDeviceTools()
  const style = 'inline-flex items-center justify-center w-11 h-11 text-[#0F766E] rounded-full hover:bg-gray-100'
  const icon = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 9a6 6 0 0 0-12 0c0 5-2 5-2 8h16c0-3-2-3-2-8M10 20a2.5 2.5 0 0 0 4 0M12 2v1"/></svg>
  return device
    ? <button className={style} aria-label="Reminders" onClick={() => window.deenOpenTool?.('reminders')}>{icon}</button>
    : <Link className={style} aria-label="Prayer reminders" href="/prayer#reminders">{icon}</Link>
}

function Controls() {
  return <div className="grid grid-cols-2 gap-2">
    <button className="bg-[#0F766E] text-white font-semibold rounded-xl p-3" onClick={() => window.deenOpenTool?.('alarms')}>Prayer alarms</button>
    <button className="border border-[#0F766E] text-[#0F766E] font-semibold rounded-xl p-3" onClick={() => window.deenOpenTool?.('reminders')}>Reminders</button>
  </div>
}

export function DeviceSettings({ children }: { children: ReactNode }) {
  const device = useDeviceTools()
  return <div className="mb-4">{device ? <Controls /> : <>
    <Link className="inline-block py-3 font-semibold text-[#0F766E]" href="/prayer#reminders">Prayer alarms and reminders →</Link>
    {children}
  </>}</div>
}

export function BrowserOnly({children}: {children: ReactNode}) {
  return useDeviceTools() ? null : children
}

export function PrayerControls({children}: {children: ReactNode}) {
  const device = useDeviceTools()
  return <div id="reminders" className="scroll-mt-24 mb-4">
    {device ? <><Controls /><p className="text-sm text-gray-600 mt-2">Check the city and calculation method in Prayer alarms. The phone saves them separately.</p></> : children}
  </div>
}
