// Pure sync logic (no network, no DOM) so it can be unit-tested.
//
// Model: every synced localStorage key has a "last modified" timestamp (ms). The server stores the same.
// Rule: the newer side wins, per key. Keys with no local timestamp (data created before first sync) are treated
// as older than anything on the server, so a server copy wins; if the server has nothing, local is pushed.

export const SYNC_PREFIX = 'deen:'
// Device-specific or internal keys that must not be synced.
export const SYNC_EXCLUDE = new Set(['deen:_ts', 'deen:notify', 'deen:coords', 'deen:place', 'deen:place-auto', 'deen:push'])

export const isSyncKey = (key: string) => key.startsWith(SYNC_PREFIX) && !SYNC_EXCLUDE.has(key)

export type RemoteRow = { key: string; value: unknown; updatedAt: number }
export type LocalEntry = { value: unknown; ts: number }
export type SyncPlan = {
  pull: RemoteRow[] // write these into local storage
  push: RemoteRow[] // upsert these on the server
}

export function planSync(local: Record<string, LocalEntry>, remote: RemoteRow[]): SyncPlan {
  const remoteByKey = new Map(remote.map((r) => [r.key, r]))
  const pull: RemoteRow[] = []
  const push: RemoteRow[] = []

  for (const r of remote) {
    if (!isSyncKey(r.key)) continue
    const l = local[r.key]
    if (!l || r.updatedAt > l.ts) pull.push(r)
  }
  for (const [key, l] of Object.entries(local)) {
    if (!isSyncKey(key)) continue
    const r = remoteByKey.get(key)
    if (!r) push.push({ key, value: l.value, updatedAt: l.ts || Date.now() })
    else if (l.ts > r.updatedAt) push.push({ key, value: l.value, updatedAt: l.ts })
  }
  return { pull, push }
}

// Reads all syncable keys (with timestamps) from a storage-like object.
export function snapshotLocal(
  storage: Pick<Storage, 'length' | 'key' | 'getItem'>,
  timestamps: Record<string, number>
): Record<string, LocalEntry> {
  const out: Record<string, LocalEntry> = {}
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (!key || !isSyncKey(key)) continue
    const raw = storage.getItem(key)
    if (raw === null) continue
    try {
      out[key] = { value: JSON.parse(raw), ts: timestamps[key] ?? 0 }
    } catch {}
  }
  return out
}

export const OWNER = 'deen-profile-owner'
type ProfileStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>
const profileKey = (key: string) => isSyncKey(key) || key === 'deen:_ts'

// Unattributed progress stays with the guest. Never infer ownership from the next login.
export function switchProfile(storage: ProfileStorage, next: string) {
  const previous = storage.getItem(OWNER) || 'guest'
  if (previous === next) return false
  const from = 'deen-profile:' + previous
  const to = 'deen-profile:' + next
  const saved = storage.getItem(to)
  const incoming: Record<string, string> = JSON.parse(saved ?? '{}')
  const current: Record<string, string> = {}
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key && profileKey(key)) current[key] = storage.getItem(key)!
  }
  const restore = (values: Record<string, string>) => {
    for (const [key, value] of Object.entries(values)) {
      if (profileKey(key) && typeof value === 'string') storage.setItem(key, value)
    }
  }
  // Save before removing anything. A quota error must stop sync.
  storage.setItem(from, JSON.stringify(current))
  try {
    for (const key of Object.keys(current)) storage.removeItem(key)
    restore(incoming)
    storage.setItem(OWNER, next)
  } catch (error) {
    for (const key of Object.keys(incoming)) if (profileKey(key)) storage.removeItem(key)
    storage.removeItem(from)
    restore(current)
    throw error
  }
  storage.removeItem(to)
  return true
}
