'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [recoveryId, setRecoveryId] = useState('')
  const [confirm, setConfirm] = useState('')
  const accountsOn = !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  useEffect(() => {
    if (!accountsOn || mode !== 'login') return
    const url = new URL(window.location.href)
    const reset = url.searchParams.has('reset')
    const auth = createClient().auth
    const { data } = auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || (session && session.user.id !== recoveryId)) {
        setRecoveryId('')
        setPassword('')
        setConfirm('')
      }
    })
    if (reset) {
      const code = url.searchParams.get('code')
      window.history.replaceState(null, '', '/login')
      const invalid = () => setError('This link is invalid or expired. Request another password reset in this browser.')
      void Promise.resolve().then(async () => {
        if (!code || url.searchParams.has('error')) return invalid()
        let verified = ''
        const listener = auth.onAuthStateChange((event, session) => {
          if (event === 'PASSWORD_RECOVERY' && session) verified = session.user.id
        })
        try {
          const flowId = url.searchParams.get('sb_flow_id') ?? undefined
          const result = await auth.exchangeCodeForSession(code, { flowId })
          if (result.error || !verified || result.data.session?.user.id !== verified) return invalid()
          setRecoveryId(verified)
        } finally {
          listener.data.subscription.unsubscribe()
        }
        setForgot(false)
        setShowPw(false)
        setError('')
      }).catch(invalid)
    }
    return () => data.subscription.unsubscribe()
  }, [accountsOn, mode, recoveryId])
  const [mailProblem, setMailProblem] = useState(false) // the confirmation e-mail could not be sent (our side): offer to carry on without an account
  const [needsConfirm, setNeedsConfirm] = useState(false) // signed in before confirming the e-mail: offer to send the link again

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    setNeedsConfirm(false)
    setMailProblem(false)

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      setError('Accounts are not configured yet. Add your Supabase keys to .env.local.')
      return
    }

    setBusy(true)
    try {
      const supabase = createClient()
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin + '/login?reset=1',
        })
        if (error) throw new Error('Could not request a reset. Please try again later.')
        setNotice('If an account exists, we sent a reset link. Open it in this browser.')
      } else if (recoveryId) {
        if (password !== confirm) throw new Error('The passwords do not match.')
        const { data } = await supabase.auth.getSession()
        if (data.session?.user.id !== recoveryId) throw new Error('Your session changed. Request another reset link.')
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        setPassword('')
        setConfirm('')
        setRecoveryId('')
        window.location.replace('/dashboard')
      } else if (mode === 'signup') {
        // Is this a real, working e-mail address? (a filter; the confirmation e-mail is what proves it is yours)
        const check = await fetch('/api/account/check-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) })
          .then((r) => r.json() as Promise<{ ok: boolean; reason?: string }>)
          .catch(() => ({ ok: true as boolean, reason: undefined as string | undefined })) // if the check itself cannot run, do not block a real person
        if (!check.ok) throw new Error(check.reason || 'Please use your real e-mail address.')
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name: name.trim() }, emailRedirectTo: window.location.origin + '/dashboard' },
        })
        if (error) throw error
        if (data.session) window.location.replace('/dashboard')
        else setNotice('We sent a confirmation link to your e-mail. Open it, then come back and sign in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          if (/not confirmed/i.test(error.message)) {
            setNeedsConfirm(true)
            throw new Error('Please confirm your e-mail first: open the link we sent you (check Spam too), then sign in.')
          }
          throw error
        }
        window.location.replace('/dashboard')
      }
    } catch (err) {
      const m = err instanceof Error ? err.message : ''
      // The mail service can fail on our side; say so plainly instead of showing a technical message.
      const mailProblem = mode === 'signup' && /sending (confirmation )?e-?mail|smtp|rate limit|too many/i.test(m)
      if (mailProblem) {
        setMailProblem(true)
        // Tell the owner (a count only, no e-mail address) so it is fixed without anyone having to report it.
        void fetch('/api/account/signup-problem', { method: 'POST' }).catch(() => {})
      }
      setError(mailProblem ? 'We could not send your confirmation e-mail just now. The owner has been told. Please try again later, or use the app without an account for now: everything still works and is saved on this device.' : m || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  const isSignup = mode === 'signup'

  // Accounts need a database to be connected first. Until then nobody should hit a dead form.
  if (!accountsOn) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm bg-white border border-gray-200 rounded-2xl p-6 space-y-4 text-center">
          <Link href="/" className="block font-black text-xl">
            ☪ <span className="text-[#0F766E]">Deen</span> <span className="text-gold">Companion</span>
          </Link>
          <h1 className="text-xl font-bold">Accounts are not switched on yet</h1>
          <p className="text-sm text-gray-600">You don’t need one. Everything works now, and your progress is saved safely on this phone. When accounts open you will be able to keep it in sync across devices.</p>
          <Link href="/dashboard" className="block w-full py-3 rounded-xl bg-[#0F766E] text-white font-semibold">
            Open the app
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-sm bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <Link href="/" className="block text-center font-black text-xl">
          ☪ <span className="text-[#0F766E]">Deen</span> <span className="text-gold">Companion</span>
        </Link>
        <p className="text-xs text-gray-600">Guest progress stays on this device, separate from your account.</p>
        <h1 className="text-xl font-bold text-center">{forgot ? 'Reset your password' : recoveryId ? 'Choose a new password' : isSignup ? 'Create your account' : 'Welcome back'}</h1>

        {isSignup && (
          <div>
            <label htmlFor="name" className="block text-sm font-medium mb-1">
              Name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
              enterKeyHint="next"
              className="w-full px-3 py-3 rounded-lg border border-gray-300 text-base"
            />
          </div>
        )}
        {!recoveryId && <div>
          <label htmlFor="email" className="block text-sm font-medium mb-1">
            Email
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            className="w-full px-3 py-3 rounded-lg border border-gray-300 text-base"
          />
        </div>}
        {!forgot && <div>
          <label htmlFor="password" className="block text-sm font-medium mb-1">
            {recoveryId ? 'New password' : 'Password'}
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isSignup || recoveryId ? 8 : 1}
              autoComplete={isSignup || recoveryId ? 'new-password' : 'current-password'}
              enterKeyHint="go"
              aria-describedby="pw-hint"
              className="w-full px-3 py-3 pr-16 rounded-lg border border-gray-300 text-base"
            />
            <button type="button" onClick={() => setShowPw((v) => !v)} aria-pressed={showPw} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-1 top-1/2 -translate-y-1/2 px-3 min-h-[44px] text-sm font-semibold text-[#0F766E]">
              {showPw ? 'Hide' : 'Show'}
            </button>
          </div>
          {(isSignup || recoveryId) && <p id="pw-hint" className="text-xs text-gray-500 mt-1">At least 8 characters.</p>}
        </div>}
        {recoveryId && <label className="block text-sm font-medium">Confirm new password
          <input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="mt-1 w-full px-3 py-3 rounded-lg border border-gray-300 text-base" />
        </label>}
        {!isSignup && !recoveryId && <button type="button" disabled={busy} className="text-sm font-semibold text-[#0F766E] underline" onClick={() => {
          setForgot(!forgot)
          setError('')
          setNotice('')
          setNeedsConfirm(false)
          setShowPw(false)
          setPassword('')
        }}>{forgot ? 'Back to sign in' : 'Forgot password?'}</button>}

        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {mailProblem && <Link href="/dashboard" className="block text-sm font-semibold text-[#0F766E] underline" data-testid="continue-without-account">Continue without an account →</Link>}
        {notice && <p role="status" className="text-sm text-[#0F766E]">{notice}</p>}
        {needsConfirm && (
          <button
            type="button"
            disabled={busy || !email}
            onClick={async () => {
              setBusy(true)
              setError('')
              try {
                const { error } = await createClient().auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + '/dashboard' } })
                if (error) throw error
                setNotice('Sent again. Open the newest e-mail (check Spam too).')
              } catch {
                setError('We could not send it just now. Please try again in a few minutes.')
              } finally {
                setBusy(false)
              }
            }}
            className="w-full py-2 rounded-xl border border-[#0F766E] text-[#0F766E] text-sm font-semibold disabled:opacity-50"
          >
            Send the confirmation e-mail again
          </button>
        )}

        <button
          disabled={busy}
          className="w-full py-3 rounded-xl bg-[#0F766E] text-white font-semibold disabled:opacity-50"
        >
          {busy ? 'Please wait…' : forgot ? 'Send reset link' : recoveryId ? 'Update password' : isSignup ? 'Sign up' : 'Sign in'}
        </button>

        <p className="text-sm text-center text-gray-600">
          {isSignup ? 'Already have an account?' : 'New here?'}{' '}
          <Link href={isSignup ? '/login' : '/signup'} className="text-[#0F766E] font-semibold">
            {isSignup ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </form>
    </main>
  )
}
