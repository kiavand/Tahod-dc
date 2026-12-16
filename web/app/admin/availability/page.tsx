import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCycle, getWorkHours } from '@/lib/cycle'
import { dayLabel, minutesOf, timeLabel } from '@/lib/time'
import { dateLabel } from '@/lib/dates'
import { btn } from '@/lib/ui'
import AvailabilityEditor from '@/components/availability-editor'

export default async function AdminAvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{ for?: string }>
}) {
  const admin = await requireAdmin()
  if (!admin) redirect('/dashboard')
  const sp = await searchParams

  const supabase = await createClient()
  const cycle = await getCycle(supabase)
  if (!cycle) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">دریافت اطلاعات هفته ناموفق بود.</p>
      </main>
    )
  }

  const work = await getWorkHours(supabase)
  const db = createAdminClient()

  const { data: people } = await db
    .from('profiles')
    .select('id, full_name, role')
    .eq('is_active', true)
    .is('deleted_at', null)
    .or('role.eq.supervisor,also_supervisor.eq.true')
    .order('full_name')
  const { data: subs } = await db
    .from('availability_submissions')
    .select('user_id')
    .eq('day', cycle.saturday)
  const done = new Set((subs ?? []).map((s) => s.user_id as string))

  const list = people ?? []
  const chosen = sp.for ? list.find((p) => p.id === sp.for) : undefined

  if (chosen) {
    let allowed: number[] | null = null
    if (chosen.role !== 'supervisor') {
      const { data: ah } = await supabase.rpc('introducer_allowed_hours', {
        p_user: chosen.id,
        p_day: cycle.saturday,
      })
      allowed = ((ah ?? []) as number[]).map(Number)
    }
    const { data: hrs } = await db
      .from('free_hours')
      .select('hour')
      .eq('user_id', chosen.id)
      .eq('day', cycle.saturday)
    return (
      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-brand-700">ساعت‌های {chosen.full_name}</h1>
          <Link href="/admin/availability" className={btn}>
            بازگشت
          </Link>
        </div>
        <p className="mb-4 rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
          شنبه {dateLabel(cycle.saturday)}
        </p>
        <AvailabilityEditor
          key={chosen.id}
          userId={chosen.id}
          day={cycle.saturday}
          initialHours={(hrs ?? []).map((h) => Number(h.hour))}
          canEdit
          workStart={work.start}
          workEnd={work.end}
          allowedHours={allowed}
        />
      </main>
    )
  }

  const notDone = list.filter((p) => !done.has(p.id as string))
  const doneList = list.filter((p) => done.has(p.id as string))

  const row = (p: { id: string; full_name: string }, ok: boolean) => (
    <Link
      key={p.id}
      href={`/admin/availability?for=${p.id}`}
      className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-brand-200 hover:bg-brand-50"
    >
      <span>{p.full_name}</span>
      <span className={`text-sm ${ok ? 'text-brand-600' : 'text-red-700'}`}>{ok ? 'ثبت شده' : 'ثبت نکرده'}</span>
    </Link>
  )

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">ساعت‌های آزاد شنبه</h1>
        <Link href="/dashboard" className={btn}>
          بازگشت
        </Link>
      </div>

      <div className="mb-4 space-y-1 rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
        <p className="font-medium">شنبه {dateLabel(cycle.saturday)}</p>
        <p>
          مهلت ثبت: {dayLabel(cycle.deadline)} ساعت {timeLabel(minutesOf(cycle.deadline))}
          {cycle.is_open ? '' : ' (تمام شده)'}
        </p>
      </div>

      <h2 className="mb-2 font-bold text-brand-700">ثبت نکرده‌اند ({notDone.length.toLocaleString('fa-IR')})</h2>
      <div className="mb-6 space-y-2">
        {notDone.length === 0 && <p className="text-sm text-brand-600">همه ثبت کرده‌اند.</p>}
        {notDone.map((p) => row(p as { id: string; full_name: string }, false))}
      </div>

      <h2 className="mb-2 font-bold text-brand-700">ثبت کرده‌اند ({doneList.length.toLocaleString('fa-IR')})</h2>
      <div className="space-y-2">
        {doneList.map((p) => row(p as { id: string; full_name: string }, true))}
      </div>
    </main>
  )
}
