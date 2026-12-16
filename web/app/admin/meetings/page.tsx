import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCycle } from '@/lib/cycle'
import { dayKey } from '@/lib/time'
import { dateLabel } from '@/lib/dates'
import type { MeetingRow } from '@/lib/meetings'
import MeetingCard from '@/components/meeting-card'

export default async function AdminMeetingsPage() {
  const admin = await requireAdmin()
  if (!admin) redirect('/dashboard')

  const supabase = await createClient()
  const cycle = await getCycle(supabase)
  if (!cycle) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">دریافت اطلاعات هفته ناموفق بود.</p>
      </main>
    )
  }

  const nowMs = Date.now()
  const { data } = await supabase.rpc('get_my_meetings', {
    p_from: new Date(nowMs - 2 * 86400000).toISOString(),
    p_to: new Date(nowMs + 9 * 86400000).toISOString(),
  })
  const rows = ((data ?? []) as MeetingRow[]).filter((m) => dayKey(m.start_at) === cycle.saturday)
  const booked = new Set(rows.filter((m) => m.status === 'scheduled').map((m) => m.member_id))

  const db = createAdminClient()
  const { data: members } = await db
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'member')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('full_name')
  const without = (members ?? []).filter((p) => !booked.has(p.id as string))

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">جلسه‌های شنبه {dateLabel(cycle.saturday)}</h1>
        <Link href="/dashboard" className="inline-flex items-center justify-center rounded-xl border border-brand-500 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
          بازگشت
        </Link>
      </div>

      <section className="mb-8 space-y-3">
        <h2 className="font-bold text-brand-700">جلسه‌ها ({rows.length.toLocaleString('fa-IR')})</h2>
        {rows.length === 0 && <p className="text-sm text-brand-600">جلسه‌ای ثبت نشده است.</p>}
        {rows.map((m) => (
          <MeetingCard key={m.id} m={m} nowMs={nowMs} showMember canCancel canDecide />
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-bold text-brand-700">اعضای بدون جلسه ({without.length.toLocaleString('fa-IR')})</h2>
        {without.map((p) => (
          <div
            key={p.id as string}
            className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-brand-200"
          >
            <span>{p.full_name as string}</span>
            <Link
              href={`/member/book?for=${p.id}`}
              className="rounded-xl border border-brand-500 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
            >
              ثبت جلسه
            </Link>
          </div>
        ))}
      </section>
    </main>
  )
}
