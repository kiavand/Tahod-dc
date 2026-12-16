import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getMe } from '@/lib/auth'
import { getMemberAccess } from '@/lib/access'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { dayLabel, fa, tehranToday, timeRange } from '@/lib/time'
import { weekLabel, weekStartOf } from '@/lib/dates'
import { seasonStats } from '@/lib/seasons'
import { btn } from '@/lib/ui'
import { levelOf } from '@/lib/levels'
import type { MeetingRow } from '@/lib/meetings'
import TaskList, { type TaskRow } from './task-list'
import AddTasks from './add-tasks'
import MemberSettings from './member-settings'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function MemberDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await getMe()
  if (!me) redirect('/login')
  if (!UUID.test(id)) redirect('/dashboard')

  const isAdmin = me.role === 'super_admin'
  const back = isAdmin ? '/admin/tasks' : '/team'
  const access = await getMemberAccess(me, id)
  if (!access) redirect(back)

  const db = createAdminClient()
  const { data: member } = await db
    .from('profiles')
    .select('id, full_name, phone, is_active, also_supervisor, role, meeting_without_introducer')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!member) redirect(back)

  const { data: links } = await db
    .from('supervisor_assignments')
    .select('supervisor_id, is_primary, is_introducer')
    .eq('member_id', id)
    .is('ended_at', null)
  const respLink = (links ?? []).find((l) => l.is_primary)
  const introLink = (links ?? []).find((l) => l.is_introducer)
  const nameIds = Array.from(
    new Set([respLink?.supervisor_id, introLink?.supervisor_id].filter(Boolean) as string[])
  )
  const names = new Map<string, string>()
  if (nameIds.length > 0) {
    const { data: ps } = await db.from('profiles').select('id, full_name').in('id', nameIds)
    for (const p of ps ?? []) names.set(p.id as string, p.full_name as string)
  }
  const respName = respLink ? (names.get(respLink.supervisor_id as string) ?? null) : null
  const introName = introLink
    ? respLink && introLink.supervisor_id === respLink.supervisor_id
      ? 'همان بالاسری مسئول'
      : (names.get(introLink.supervisor_id as string) ?? null)
    : null

  const wk = weekStartOf(tehranToday())
  const { data: taskData } = await db
    .from('tasks')
    .select('id, title, done, week_start')
    .eq('member_id', id)
    .is('removed_at', null)
    .order('created_at')
  const all = (taskData ?? []) as { id: string; title: string; done: boolean; week_start: string }[]
  const current: TaskRow[] = all.filter((t) => t.week_start === wk)
  const carried: TaskRow[] = all.filter((t) => t.week_start < wk && !t.done)
  const past = all.filter((t) => t.week_start < wk)
  const weeks = Array.from(new Set(past.map((t) => t.week_start))).sort().reverse()

  let stats: ReturnType<typeof seasonStats> = []
  if (access.canReports) {
    const byWeek = new Map<string, { total: number; done: number }>()
    for (const t of all) {
      const cur = byWeek.get(t.week_start) ?? { total: 0, done: 0 }
      cur.total++
      if (t.done) cur.done++
      byWeek.set(t.week_start, cur)
    }
    stats = seasonStats(Array.from(byWeek, ([week_start, v]) => ({ week_start, total: v.total, done: v.done })))
  }

  const supabase = await createClient()
  const nowMs = Date.now()
  const { data: ms } = await supabase.rpc('get_my_meetings', {
    p_from: new Date(nowMs - 365 * 86400000).toISOString(),
    p_to: new Date(nowMs + 60 * 86400000).toISOString(),
  })
  const meetings = ((ms ?? []) as MeetingRow[])
    .filter((m) => m.member_id === id)
    .sort((a, b) => b.start_at.localeCompare(a.start_at))

  let candidates: { id: string; full_name: string }[] = []
  if (access.canSettings) {
    const { data: cs } = await db
      .from('profiles')
      .select('id, full_name')
      .eq('is_active', true)
      .is('deleted_at', null)
      .or('role.eq.supervisor,also_supervisor.eq.true')
      .neq('id', id)
      .neq('id', me.id)
      .order('full_name')
    candidates = (cs ?? []).map((c) => ({ id: c.id as string, full_name: c.full_name as string }))
  }
  const introducerValue = !introLink || introLink.supervisor_id === me.id ? 'self' : (introLink.supervisor_id as string)

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">{member.full_name}</h1>
        <Link href={back} className={btn}>
          بازگشت
        </Link>
      </div>

      <section className="mb-6 space-y-1 rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
        <p>بالاسری مسئول: {respName ?? '—'}</p>
        <p>معرف: {introName ?? 'تعیین نشده'}</p>
        {!member.is_active && <p className="text-red-700">این حساب غیرفعال است.</p>}
      </section>

      {access.canSettings && (
        <MemberSettings
          member={{
            id: member.id as string,
            full_name: member.full_name as string,
            phone: (member.phone as string | null) ?? null,
            is_active: Boolean(member.is_active),
            level: levelOf({ role: member.role as string, also_supervisor: Boolean(member.also_supervisor) }),
            without_introducer: Boolean(member.meeting_without_introducer),
          }}
          introducerId={introducerValue}
          candidates={candidates}
          isAdmin={isAdmin}
          hasIntroducer={Boolean(introLink)}
        />
      )}

      <TaskList current={current} carried={carried} canManage={access.canManage} />

      {access.canReports && (
        <section className="mt-8 space-y-2">
          <h2 className="font-bold text-brand-700">درصد انجام تعهدها (فصل‌به‌فصل)</h2>
          {stats.length === 0 && <p className="text-sm text-brand-600">هنوز تعهدی ثبت نشده است.</p>}
          {stats.map((s) => (
            <div
              key={s.label}
              className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-brand-200"
            >
              <span>{s.label}</span>
              <span className="text-sm">
                {fa(s.done)} از {fa(s.total)} · <b className="text-brand-700">{fa(s.percent)}٪</b>
              </span>
            </div>
          ))}
        </section>
      )}

      {weeks.length > 0 && (
        <section className="mt-8 space-y-3">
          <h2 className="font-bold text-brand-700">سوابق تعهدهای هفته‌های قبل</h2>
          {weeks.map((w) => (
            <div key={w} className="rounded-2xl bg-white p-4 ring-1 ring-brand-200">
              <p className="mb-2 text-sm font-medium">{weekLabel(w)}</p>
              <ul className="space-y-1 text-sm">
                {past
                  .filter((t) => t.week_start === w)
                  .map((t) => (
                    <li key={t.id} className="flex gap-2">
                      <span className={t.done ? 'text-brand-700' : 'text-red-700'}>{t.done ? '✓' : '○'}</span>
                      <span>{t.title}</span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      <section className="mt-8 space-y-2">
        <h2 className="font-bold text-brand-700">سوابق جلسه‌ها</h2>
        {meetings.length === 0 && <p className="text-sm text-brand-600">هنوز جلسه‌ای ثبت نشده است.</p>}
        {meetings.map((m) => (
          <div key={m.id} className="rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{dayLabel(m.start_at)}</p>
              <span className={m.status === 'cancelled' ? 'text-red-700' : 'text-brand-600'}>
                {m.status === 'cancelled'
                  ? 'لغو شد'
                  : new Date(m.end_at).getTime() <= nowMs
                    ? 'برگزار شد'
                    : 'برنامه‌ریزی‌شده'}
              </span>
            </div>
            <p>{timeRange(m.start_at, m.end_at)}</p>
            <p className="text-brand-600">محل: {m.location_or_link ?? '—'}</p>
            {m.status === 'cancelled' && m.cancel_reason && (
              <p className="text-red-700">دلیل لغو: {m.cancel_reason}</p>
            )}
          </div>
        ))}
      </section>

      {access.canAdd && (
        <div className="mt-8">
          <AddTasks memberId={id} />
        </div>
      )}
    </main>
  )
}
