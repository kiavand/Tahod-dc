import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/auth'
import LogoutButton from '../dashboard/logout-button'

export default async function MemberPage() {
  const me = await getMe()
  if (!me) redirect('/login')

  const supabase = await createClient()
  const { data: links } = await supabase
    .from('supervisor_assignments')
    .select('supervisor_id, is_primary, is_introducer')
    .eq('member_id', me.id)
    .is('ended_at', null)

  const list = links ?? []
  const resp = list.find((l) => l.is_primary)
  const intro = list.find((l) => l.is_introducer)
  if (me.role !== 'member' && !resp) redirect('/dashboard')

  const ids = Array.from(new Set(list.map((l) => l.supervisor_id)))
  const names: Record<string, string> = {}
  if (ids.length > 0) {
    const { data: people } = await supabase.from('profiles').select('id, full_name').in('id', ids)
    for (const p of people ?? []) names[p.id] = p.full_name
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl bg-white p-6 ring-1 ring-brand-200">
        <h1 className="mb-1 text-xl font-bold text-brand-700">سلام، {me.full_name}</h1>
        <p className="mb-6 text-sm text-brand-600">صفحه‌ی عضو</p>

        {resp ? (
          <div className="mb-6 space-y-1 rounded-xl bg-brand-50 p-4 text-sm">
            <p>بالاسری مسئول: {names[resp.supervisor_id] ?? 'نامشخص'}</p>
            <p>معرف: {intro ? (names[intro.supervisor_id] ?? 'نامشخص') : 'هنوز تعیین نشده'}</p>
          </div>
        ) : (
          <p className="mb-6 rounded-xl bg-brand-50 p-4 text-sm">
            هنوز بالاسری مسئول برای شما تعیین نشده است. با مدیر کل تماس بگیرید.
          </p>
        )}

        <p className="mb-6 text-sm text-brand-600">
          گرفتن وقت جلسه و تعهدهای هفته در مرحله‌های بعد به این صفحه اضافه می‌شود.
        </p>

        <div className="flex items-center gap-3">
          <LogoutButton />
          <Link href="/dashboard?switch=1" className="text-sm text-brand-600 underline">
            تغییر حالت ورود
          </Link>
        </div>
      </div>
    </main>
  )
}
