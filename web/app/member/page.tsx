import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/auth'
import { dateLabel, weekStartOf } from '@/lib/dates'
import { dayLabel, minutesOf, tehranToday, timeLabel } from '@/lib/time'
import TaskChecklist from '@/components/task-checklist'
import type { BookingOption, MeetingRow } from '@/lib/meetings'
import MeetingCard from '@/components/meeting-card'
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

  const { data: optData } = await supabase.rpc('get_booking_options', { p_member: me.id })
  const opts = (optData ?? []) as BookingOption[]
  const first = opts[0]
  const state = first?.state ?? 'no_supervisor'
  const nowMs = Date.now()

  let mine: MeetingRow | null = null
  if (state === 'has_meeting') {
    const { data: ms } = await supabase.rpc('get_my_meetings', {
      p_from: new Date(nowMs - 2 * 86400000).toISOString(),
      p_to: new Date(nowMs + 9 * 86400000).toISOString(),
    })
    mine =
      ((ms ?? []) as MeetingRow[]).find((x) => x.member_id === me.id && x.status === 'scheduled') ?? null
  }

  const wk = weekStartOf(tehranToday())
  const { data: taskRows } = await supabase
    .from('tasks')
    .select('id, title, done, week_start')
    .eq('member_id', me.id)
    .is('removed_at', null)
    .order('created_at')
  const allTasks = (taskRows ?? []) as { id: string; title: string; done: boolean; week_start: string }[]
  const currentTasks = allTasks.filter((t) => t.week_start === wk)
  const carriedTasks = allTasks.filter((t) => t.week_start < wk && !t.done)

  const box = 'rounded-xl bg-brand-50 p-4 text-sm'

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="space-y-4 rounded-2xl bg-white p-6 ring-1 ring-brand-200">
        <div>
          <h1 className="mb-1 text-xl font-bold text-brand-700">سلام، {me.full_name}</h1>
          <p className="text-sm text-brand-600">صفحه‌ی عضو</p>
        </div>

        {resp ? (
          <div className={`${box} space-y-1`}>
            <p>بالاسری مسئول: {names[resp.supervisor_id] ?? 'نامشخص'}</p>
            <p>
              معرف:{' '}
              {intro
                ? intro.supervisor_id === resp.supervisor_id
                  ? 'همان بالاسری مسئول'
                  : (names[intro.supervisor_id] ?? 'نامشخص')
                : 'هنوز تعیین نشده'}
            </p>
          </div>
        ) : (
          <p className={box}>هنوز بالاسری مسئول برای شما تعیین نشده است. با مدیر کل تماس بگیرید.</p>
        )}

        {state === 'has_meeting' && mine && (
          <div className="space-y-2">
            <h2 className="font-bold text-brand-700">جلسه‌ی این هفته</h2>
            <MeetingCard m={mine} nowMs={nowMs} showMember={false} canCancel canDecide={false} />
          </div>
        )}
        {state === 'has_meeting' && !mine && (
          <p className={box}>جلسه‌ی این هفته ثبت شده است.</p>
        )}

        {state === 'not_open' && first && (
          <p className={box}>
            رزرو جلسه‌ی شنبه {dateLabel(first.saturday)} از {dayLabel(first.opens_at)} ساعت{' '}
            {timeLabel(minutesOf(first.opens_at))} باز می‌شود.
          </p>
        )}
        {state === 'closed' && (
          <p className={box}>مهلت رزرو تمام شده است. با بالاسری مسئول خود تماس بگیرید.</p>
        )}
        {state === 'open' && first && (
          <Link
            href="/member/book"
            className="block rounded-xl bg-brand-700 py-3 text-center font-medium text-white hover:bg-brand-600"
          >
            رزرو جلسه‌ی شنبه {dateLabel(first.saturday)}
          </Link>
        )}

        <TaskChecklist current={currentTasks} carried={carriedTasks} />

        <div className="flex items-center gap-3">
          <LogoutButton />
          <Link href="/dashboard?switch=1" className="inline-flex items-center justify-center rounded-xl border border-brand-500 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
            تغییر حالت ورود
          </Link>
        </div>
      </div>
    </main>
  )
}
