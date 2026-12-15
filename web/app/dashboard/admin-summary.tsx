import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCycle } from '@/lib/cycle'
import { dayKey, fa, tehranToday } from '@/lib/time'
import { dateLabel, weekStartOf } from '@/lib/dates'
import type { MeetingRow } from '@/lib/meetings'

type P = { id: string; full_name: string; role: string; is_active: boolean; also_supervisor: boolean }

export default async function AdminSummary() {
  const supabase = await createClient()
  const db = createAdminClient()
  const cycle = await getCycle(supabase)

  const { data: profs } = await db
    .from('profiles')
    .select('id, full_name, role, is_active, also_supervisor')
    .is('deleted_at', null)
  const people = (profs ?? []) as P[]
  const members = people.filter((p) => p.role === 'member')
  const activeMembers = members.filter((p) => p.is_active)
  const supervisors = people.filter((p) => (p.role === 'supervisor' || p.also_supervisor) && p.is_active)

  let scheduled = 0
  let cancelled = 0
  let pending = 0
  const booked = new Set<string>()
  const subIds = new Set<string>()

  if (cycle) {
    const now = Date.now()
    const { data } = await supabase.rpc('get_my_meetings', {
      p_from: new Date(now - 2 * 86400000).toISOString(),
      p_to: new Date(now + 9 * 86400000).toISOString(),
    })
    const rows = ((data ?? []) as MeetingRow[]).filter((m) => dayKey(m.start_at) === cycle.saturday)
    for (const m of rows) {
      if (m.status === 'scheduled') {
        scheduled++
        booked.add(m.member_id)
        if (m.request_id) pending++
      } else if (m.status === 'cancelled') cancelled++
    }

    const { data: subs } = await db.from('availability_submissions').select('user_id').eq('day', cycle.saturday)
    for (const s of subs ?? []) subIds.add(s.user_id as string)
  }

  const withoutMeeting = activeMembers.filter((p) => !booked.has(p.id))
  const notRegistered = supervisors.filter((p) => !subIds.has(p.id))

  const wk = weekStartOf(tehranToday())
  const { data: tk } = await db.from('tasks').select('done').eq('week_start', wk).is('removed_at', null)
  const tTotal = (tk ?? []).length
  const tDone = (tk ?? []).filter((t) => t.done).length

  const card = 'block rounded-xl bg-brand-50 p-3 text-center hover:bg-brand-100'
  const num = 'text-xl font-bold text-brand-700'

  return (
    <div className="mb-6 space-y-3">
      {cycle && (
        <p className="text-sm font-medium">هفته‌ی جلسه‌ی شنبه {dateLabel(cycle.saturday)}</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Link href="/admin/users" className={card}>
          <p className={num}>{fa(activeMembers.length)}</p>
          <p className="text-xs">
            عضو فعال{members.length > activeMembers.length ? ` (${fa(members.length - activeMembers.length)} غیرفعال)` : ''}
          </p>
        </Link>
        <Link href="/admin/users" className={card}>
          <p className={num}>{fa(supervisors.length)}</p>
          <p className="text-xs">بالاسری و معرف فعال</p>
        </Link>
        <Link href="/admin/meetings" className={card}>
          <p className={num}>{fa(scheduled)}</p>
          <p className="text-xs">جلسه‌ی ثبت‌شده{cancelled > 0 ? ` (${fa(cancelled)} لغو)` : ''}</p>
        </Link>
        <Link href="/admin/meetings" className={card}>
          <p className={num}>{fa(withoutMeeting.length)}</p>
          <p className="text-xs">عضو بدون جلسه</p>
        </Link>
        <Link href="/admin/meetings" className={card}>
          <p className={num}>{fa(pending)}</p>
          <p className="text-xs">درخواست منتظر تأیید</p>
        </Link>
        <Link href="/admin/tasks" className={card}>
          <p className={num}>
            {fa(tDone)} از {fa(tTotal)}
          </p>
          <p className="text-xs">تعهد انجام‌شده‌ی این هفته</p>
        </Link>
      </div>

      <div className="rounded-xl bg-brand-50 p-3 text-sm">
        <div className="mb-1 flex items-center justify-between">
          <p className="font-medium">ساعت آزاد ثبت‌نشده ({fa(notRegistered.length)})</p>
          <Link href="/admin/availability" className="text-xs text-brand-600 underline">
            مشاهده
          </Link>
        </div>
        {notRegistered.length === 0 ? (
          <p className="text-brand-600">همه ثبت کرده‌اند.</p>
        ) : (
          <p>
            {notRegistered
              .slice(0, 8)
              .map((p) => p.full_name)
              .join('، ')}
            {notRegistered.length > 8 ? ` و ${fa(notRegistered.length - 8)} نفر دیگر` : ''}
          </p>
        )}
      </div>
    </div>
  )
}
