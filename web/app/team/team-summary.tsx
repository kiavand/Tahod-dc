import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCycle } from '@/lib/cycle'
import { dayKey, dayLabel, fa, minutesOf, tehranToday, timeLabel } from '@/lib/time'
import { dateLabel, weekStartOf } from '@/lib/dates'
import type { MeetingRow } from '@/lib/meetings'

export default async function TeamSummary({ userId }: { userId: string }) {
  const supabase = await createClient()
  const db = createAdminClient()
  const cycle = await getCycle(supabase)
  if (!cycle) return null

  const { data: links } = await db
    .from('supervisor_assignments')
    .select('member_id')
    .eq('supervisor_id', userId)
    .eq('is_primary', true)
    .is('ended_at', null)
  const ids = (links ?? []).map((l) => l.member_id as string)

  const { data: sub } = await supabase
    .from('availability_submissions')
    .select('user_id')
    .eq('user_id', userId)
    .eq('day', cycle.saturday)
    .maybeSingle()

  const now = Date.now()
  const { data: ms } = await supabase.rpc('get_my_meetings', {
    p_from: new Date(now - 2 * 86400000).toISOString(),
    p_to: new Date(now + 9 * 86400000).toISOString(),
  })
  const mine = ((ms ?? []) as MeetingRow[]).filter(
    (m) => dayKey(m.start_at) === cycle.saturday && m.my_roles.includes('responsible') && m.status === 'scheduled'
  )
  const meetingOf = new Map(mine.map((m) => [m.member_id, m]))
  const pending = mine.filter((m) => m.request_id).length

  let names: { id: string; full_name: string }[] = []
  const stat = new Map<string, { total: number; done: number }>()
  if (ids.length > 0) {
    const { data: profs } = await db
      .from('profiles')
      .select('id, full_name')
      .in('id', ids)
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('full_name')
    names = (profs ?? []) as { id: string; full_name: string }[]

    const wk = weekStartOf(tehranToday())
    const { data: tk } = await db
      .from('tasks')
      .select('member_id, done, week_start')
      .in('member_id', ids)
      .is('removed_at', null)
    for (const t of tk ?? []) {
      const ws = t.week_start as string
      if (!(ws === wk || (ws < wk && !t.done))) continue
      const cur = stat.get(t.member_id as string) ?? { total: 0, done: 0 }
      cur.total++
      if (t.done) cur.done++
      stat.set(t.member_id as string, cur)
    }
  }

  const withMeeting = names.filter((n) => meetingOf.has(n.id)).length
  const card = 'rounded-xl bg-brand-50 p-3 text-center'
  const num = 'text-xl font-bold text-brand-700'

  return (
    <section className="mb-6 space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
      <h2 className="font-bold text-brand-700">وضعیت این هفته (شنبه {dateLabel(cycle.saturday)})</h2>

      <div className={`rounded-xl p-3 text-sm ${sub ? 'bg-brand-50' : 'bg-red-50 text-red-700'}`}>
        {sub ? (
          <p>ساعت‌های آزاد شما ثبت شده است.</p>
        ) : (
          <p>
            ساعت‌های آزاد شنبه را هنوز ثبت نکرده‌اید.{' '}
            {cycle.is_open
              ? `مهلت: ${dayLabel(cycle.deadline)} ساعت ${timeLabel(minutesOf(cycle.deadline))}.`
              : 'مهلت ثبت تمام شده است.'}{' '}
            <Link href="/team/availability" className="underline">
              ثبت
            </Link>
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className={card}>
          <p className={num}>{fa(withMeeting)} از {fa(names.length)}</p>
          <p className="text-xs">عضو با جلسه</p>
        </div>
        <Link href="/team/meetings" className={`${card} hover:bg-brand-100`}>
          <p className={num}>{fa(pending)}</p>
          <p className="text-xs">درخواست منتظر</p>
        </Link>
        <Link href="/team/meetings" className={`${card} hover:bg-brand-100`}>
          <p className={num}>{fa(mine.length)}</p>
          <p className="text-xs">جلسه‌ی شنبه</p>
        </Link>
      </div>

      {names.length > 0 && (
        <div className="space-y-2">
          {names.map((n) => {
            const m = meetingOf.get(n.id)
            const t = stat.get(n.id)
            return (
              <div key={n.id} className="flex items-center justify-between rounded-xl bg-brand-50 px-3 py-2 text-sm">
                <span>{n.full_name}</span>
                <span className="text-xs text-brand-600">
                  {m ? `جلسه: ${timeLabel(minutesOf(m.start_at))}` : 'بدون جلسه'}
                  {' · '}
                  {t ? `تعهد: ${fa(t.done)} از ${fa(t.total)}` : 'بدون تعهد'}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
