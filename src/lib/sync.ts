'use client'

// Cross-device sync of the user's progress via Supabase (table `user_data`, see supabase/schema.sql).
// Active only when Supabase env vars are set AND the user is signed in; otherwise the app stays fully local.

import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CHANGED_EVENT, PULLED_EVENT, TS_KEY, readTimestamps } from './storage'
import { OWNER, switchProfile, isSyncKey, planSync, snapshotLocal, type RemoteRow } from './sync-core'

export type SyncState = 'off' | 'signed-out' | 'syncing' | 'synced' | 'error'
export type SyncStatus = { state: SyncState; email?: string; lastSync?: number; message?: string }

let status: SyncStatus = { state: 'off' }
const listeners = new Set<(s: SyncStatus) => void>()
function setStatus(next: SyncStatus) {
  status = next
  listeners.forEach((l) => l(status))
}
export function useSyncStatus(): SyncStatus {
  const [s, setS] = useState<SyncStatus>({ state: 'off' })
  useEffect(() => {
    listeners.add(setS)
    setS(status)
    return () => {
      listeners.delete(setS)
    }
  }, [])
  return s
}

export const supabaseConfigured = () =>
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

async function fetchRemote(sb: SupabaseClient, userId: string): Promise<RemoteRow[]> {
  const { data, error } = await sb.from('user_data').select('key,value,updated_at').eq('user_id', userId)
  if (error) throw error
  return (data ?? []).map((r: { key: string; value: unknown; updated_at: string }) => ({
    key: r.key,
    value: r.value,
    updatedAt: Date.parse(r.updated_at),
  }))
}

async function pushRemote(sb: SupabaseClient, userId: string, rows: RemoteRow[]) {
  if (!rows.length) return
  const { error } = await sb.from('user_data').upsert(
    rows.map((r) => ({ user_id: userId, key: r.key, value: r.value, updated_at: new Date(r.updatedAt).toISOString() })),
    { onConflict: 'user_id,key' }
  )
  if (error) throw error
}

async function fullSync(sb: SupabaseClient, userId: string, current: () => boolean) {
  const remote = await fetchRemote(sb, userId)
  if (!current()) return
  const ts = readTimestamps()
  const plan = planSync(snapshotLocal(localStorage, ts), remote)

  if (plan.pull.length) {
    for (const r of plan.pull) {
      localStorage.setItem(r.key, JSON.stringify(r.value))
      ts[r.key] = r.updatedAt
    }
    localStorage.setItem(TS_KEY, JSON.stringify(ts))
    window.dispatchEvent(new CustomEvent(PULLED_EVENT, { detail: { keys: plan.pull.map((r) => r.key) } }))
  }
  await pushRemote(sb, userId, plan.push)
}

let started = false
// Call once from the app shell. Safe to call repeatedly.
export function startSync() {
  if (started || typeof window === 'undefined') return
  if (!supabaseConfigured()) return
  started = true

  // The Supabase library is large, so it is only downloaded when sync is actually configured.
  const begin = (sb: SupabaseClient) => {
  let userId: string | null = null
  let timer: number | undefined
  const dirty = new Set<string>()

  let generation = 0
  function guard(id: string) {
    const version = generation
    return () => version === generation && localStorage.getItem(OWNER) === id
  }

  const run = async () => {
    if (!userId) return
    const current = guard(userId)
    if (!current()) return
    setStatus({ ...status, state: 'syncing' })
    try {
      await fullSync(sb, userId, current)
      if (current()) setStatus({ state: 'synced', email: status.email, lastSync: Date.now() })
    } catch (e) {
      if (!current()) return
      setStatus({ state: 'error', email: status.email, message: e instanceof Error ? e.message : 'Sync failed' })
    }
  }

  const flush = async () => {
    if (!userId || !dirty.size) return
    const current = guard(userId)
    if (!current()) return
    const keys = [...dirty]
    dirty.clear()
    try {
      const ts = readTimestamps()
      const rows: RemoteRow[] = []
      for (const key of keys) {
        const raw = localStorage.getItem(key)
        if (raw === null) continue
        rows.push({ key, value: JSON.parse(raw), updatedAt: ts[key] ?? Date.now() })
      }
      await pushRemote(sb, userId, rows)
      if (current()) setStatus({ state: 'synced', email: status.email, lastSync: Date.now() })
    } catch (e) {
      if (!current()) return
      keys.forEach((k) => dirty.add(k))
      setStatus({ state: 'error', email: status.email, message: e instanceof Error ? e.message : 'Sync failed' })
    }
  }

  window.addEventListener(CHANGED_EVENT, (e) => {
    const key = (e as CustomEvent<{ key: string }>).detail?.key
    if (!userId || !key || !isSyncKey(key)) return
    dirty.add(key)
    window.clearTimeout(timer)
    timer = window.setTimeout(flush, 1500)
  })

  window.addEventListener('online', run)
  window.addEventListener('storage', e => {
    if (e.key === OWNER) window.location.reload()
  })
  sb.auth.onAuthStateChange((event, session) => {
    const id = session?.user.id ?? null
    if (event !== 'INITIAL_SESSION' && id === userId && status.state !== 'error') return
    generation++
    window.clearTimeout(timer)
    dirty.clear()
    userId = null
    try {
      const changed = switchProfile(localStorage, id ?? 'guest')
      if (changed && !['/login', '/signup'].includes(location.pathname)) {
        location.reload()
        return
      }
    } catch {
      setStatus({ state: 'error', email: session?.user.email, message: 'Cannot switch profiles. Check browser storage and reload.' })
      return
    }
    userId = id
    if (session) {
      setStatus({ state: 'syncing', email: session.user.email })
      window.setTimeout(run, 0)
    } else {
      setStatus({ state: 'signed-out' })
    }
  })
  }
  void import('./supabase').then(({ createClient }) => begin(createClient()))
}

export async function signOut() {
  if (!supabaseConfigured()) return
  const { createClient } = await import('./supabase')
  const { error } = await createClient().auth.signOut()
  if (error) throw error
}

// Deletes the signed-in person's own account and the progress saved online. Data on this phone is left alone.
export async function deleteMyAccount(): Promise<{ ok: boolean; error?: string }> {
  if (!supabaseConfigured()) return { ok: false, error: 'Accounts are not switched on here.' }
  const { createClient } = await import('./supabase')
  const sb = createClient()
  const { data } = await sb.auth.getSession()
  const token = data.session?.access_token
  if (!token) return { ok: false, error: 'Please sign in first.' }
  const res = await fetch('/api/account/delete', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) return { ok: false, error: body.error || 'Could not delete the account.' }
  await sb.auth.signOut().catch(() => {})
  return { ok: true }
}
