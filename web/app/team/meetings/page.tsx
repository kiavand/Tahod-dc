import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireSupervisor } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCycle } from '@/lib/cycle'
import { dayKey } from '@/lib/time'
import { dateLabel } from '@/lib/dates'
import type { MeetingRow } from '@/lib/meetings'
import MeetingCard from '@/components/meeting-card'

export default async function TeamMeetingsPage() {
  const me = await requireSupervisor()
  if (!me) redirect('/dashboard')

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
  const asResp = rows.filter((m) => m.my_roles.includes('responsible'))
  const asIntro = rows.filter((m) => m.my_roles.includes('introducer') && !m.my_roles.includes('responsible'))
  const pendingCount = asResp.filter((m) => m.status === 'scheduled' && m.request_id).length

  const db = createAdminClient()
  const { data: links } = await db
    .from('supervisor_assignments')
    .select('member_id')
    .eq('supervisor_id', me.id)
    .eq('is_primary', true)
    .is('ended_at', null)
  const ids = (links ?? []).map((l) => l.member_id as string)
  let without: { id: string; full_name: string }[] = []
  if (ids.length > 0) {
    const { data: profs } = await db
      .from('profiles')
      .select('id, full_name')
      .in('id', ids)
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('full_name')
    const booked = new Set(asResp.filter((m) => m.status === 'scheduled').map((m) => m.member_id))
    without = (profs ?? [])
      .filter((p) => !booked.has(p.id as string))
      .map((p) => ({ id: p.id as string, full_name: p.full_name as string }))
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">جلسه‌های شنبه {dateLabel(cycle.saturday)}</h1>
        <Link href="/team" className="inline-flex items-center justify-center rounded-xl border border-brand-500 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
          بازگشت
        </Link>
      </div>

      {pendingCount > 0 && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {pendingCount.toLocaleString('fa-IR')} درخواست منتظر تأیید شماست.
        </p>
      )}

      <section className="mb-8 space-y-3">
        <h2 className="font-bold text-brand-700">به‌عنوان بالاسری مسئول</h2>
        {asResp.length === 0 && <p className="text-sm text-brand-600">هنوز جلسه‌ای ثبت نشده است.</p>}
        {asResp.map((m) => (
          <MeetingCard key={m.id} m={m} nowMs={nowMs} showMember canCancel canDecide />
        ))}
      </section>

      {without.length > 0 && (
        <section className="mb-8 space-y-2">
          <h2 className="font-bold text-brand-700">اعضایی که هنوز جلسه ندارند</h2>
          <div className="rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
            {without.map((w) => (
              <p key={w.id}>{w.full_name}</p>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-bold text-brand-700">به‌عنوان معرف</h2>
        {asIntro.length === 0 && <p className="text-sm text-brand-600">جلسه‌ای به‌عنوان معرف ندارید.</p>}
        {asIntro.map((m) => (
          <MeetingCard key={m.id} m={m} nowMs={nowMs} showMember canCancel={false} canDecide={false} />
        ))}
      </section>
    </main>
  )
}
