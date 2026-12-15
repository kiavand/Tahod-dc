import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/auth'
import { fa, tehranToday } from '@/lib/time'
import { weekLabel, weekStartOf } from '@/lib/dates'
import { seasonStats, type WeekStat } from '@/lib/seasons'
import TaskManager, { type TaskRow } from './task-manager'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function TasksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const me = await getMe()
  if (!me) redirect('/login')
  if (!UUID.test(id)) redirect('/dashboard')

  const supabase = await createClient()
  const isAdmin = me.role === 'super_admin'
  let canManage = isAdmin
  let canReports = isAdmin

  if (!isAdmin) {
    const { data: a } = await supabase
      .from('supervisor_assignments')
      .select('can_view_plans, can_manage_commitments, can_view_reports')
      .eq('member_id', id)
      .eq('supervisor_id', me.id)
      .eq('is_primary', true)
      .is('ended_at', null)
      .maybeSingle()
    if (!a || !a.can_view_plans) redirect('/team')
    canManage = Boolean(a.can_manage_commitments)
    canReports = Boolean(a.can_view_reports)
  }

  const { data: member } = await supabase.from('profiles').select('full_name').eq('id', id).maybeSingle()
  if (!member) redirect(isAdmin ? '/admin/tasks' : '/team')

  const wk = weekStartOf(tehranToday())
  const { data } = await supabase
    .from('tasks')
    .select('id, title, done, week_start')
    .eq('member_id', id)
    .is('removed_at', null)
    .order('created_at')
  const all = (data ?? []) as { id: string; title: string; done: boolean; week_start: string }[]

  const current: TaskRow[] = all.filter((t) => t.week_start === wk)
  const carried: TaskRow[] = all.filter((t) => t.week_start < wk && !t.done)
  const past = all.filter((t) => t.week_start < wk)

  const weeks = Array.from(new Set(past.map((t) => t.week_start))).sort().reverse()

  let stats: ReturnType<typeof seasonStats> = []
  if (canReports) {
    const { data: st } = await supabase.rpc('get_task_stats', { p_member: id })
    stats = seasonStats((st ?? []) as WeekStat[])
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">تعهدهای {member.full_name}</h1>
        <Link href={isAdmin ? '/admin/tasks' : '/team'} className="text-sm text-brand-600 underline">
          بازگشت
        </Link>
      </div>

      <TaskManager memberId={id} current={current} carried={carried} canManage={canManage} />

      {canReports && (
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
          <h2 className="font-bold text-brand-700">سوابق هفته‌های قبل</h2>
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
    </main>
  )
}
