import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import MeetingsList, { type Meeting } from './meetings-list'

export default async function MeetingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: me } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .maybeSingle()
  if (!me || !me.is_active) redirect('/dashboard')

  const now = Date.now()
  const { data, error } = await supabase.rpc('get_my_meetings', {
    p_from: new Date(now - 14 * 86400000).toISOString(),
    p_to: new Date(now + 120 * 86400000).toISOString(),
  })

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">جلسه‌ها</h1>
        <Link href="/dashboard" className="text-sm text-brand-600 underline">
          بازگشت
        </Link>
      </div>
      <Link
        href="/meetings/new"
        className="mb-4 block rounded-xl bg-brand-700 py-3 text-center font-medium text-white hover:bg-brand-600"
      >
        رزرو جلسه جدید
      </Link>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          دریافت جلسه‌ها ناموفق بود: {error.message}
        </p>
      ) : (
        <MeetingsList
          meetings={(data ?? []) as Meeting[]}
          isAdmin={me.role === 'super_admin'}
          currentUserId={user.id}
          nowMs={now}
        />
      )}
    </main>
  )
}
