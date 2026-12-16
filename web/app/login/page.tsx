'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const data = new FormData(e.currentTarget)
    const identifier = String(data.get('identifier') ?? '').trim().toLowerCase()
    const password = String(data.get('password') ?? '')

    if (!identifier || !password) {
      setError('نام کاربری و رمز عبور را وارد کنید.')
      return
    }

    setPending(true)
    const email = identifier.includes('@') ? identifier : `${identifier}@tahod.local`
    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (signInError) {
      setError('نام کاربری یا رمز عبور درست نیست.')
      setPending(false)
      return
    }
    router.replace('/dashboard')
    router.refresh()
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm ring-1 ring-brand-200">
        <h1 className="mb-1 text-2xl font-bold text-brand-700">تعهد و برنامه‌ریزی</h1>
        <p className="mb-6 text-sm text-brand-600">برای ورود، اطلاعات حساب خود را وارد کنید.</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="identifier" className="mb-1 block text-sm">نام کاربری یا ایمیل</label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              dir="ltr"
              autoComplete="username"
              autoCapitalize="none"
              required
              className="w-full rounded-xl border border-brand-200 px-3 py-3 text-left outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-sm">رمز عبور</label>
            <input
              id="password"
              name="password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              required
              className="w-full rounded-xl border border-brand-200 px-3 py-3 text-left outline-none focus:border-brand-500"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white transition hover:bg-brand-600 disabled:opacity-60"
          >
            {pending ? 'در حال ورود…' : 'ورود'}
          </button>
        </form>
      </div>
    </main>
  )
}
