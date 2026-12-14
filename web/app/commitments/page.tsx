import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { addDays, tehranToday } from '@/lib/time'
import { isValidDate, weekLabel, weekStartOf } from '@/lib/dates'
import Board, { type Commitment, type Report } from './board'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function CommitmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string; week?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: me } = await supabase
    .from('profiles')
    .select('full_name, role, is_active')
    .eq('id', user.id)
    .maybeSingle()
  if (!me || !me.is_active) redirect('/dashboard')

  const isAdmin = me.role === 'super_admin'
  const isMemberRole = me.role === 'member'
  const today = tehranToday()
  const week = sp.week && isValidDate(sp.week) ? weekStartOf(sp.week) : weekStartOf(today)

  let memberId = user.id
  let memberName = me.full_name

  if (!isMemberRole) {
    let people: { id: string; full_name: string }[] = []
    if (isAdmin) {
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('role', 'member')
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('full_name')
      people = data ?? []
    } else {
      const { data: asg } = await supabase
        .from('supervisor_assignments')
        .select('member_id')
        .eq('supervisor_id', user.id)
        .eq('can_view_plans', true)
        .is('ended_at', null)
      const ids = (asg ?? []).map((a) => a.member_id)
      if (ids.length > 0) {
        const { data } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', ids)
          .eq('is_active', true)
          .is('deleted_at', null)
          .order('full_name')
        people = data ?? []
      }
    }

    const chosen = sp.member && UUID.test(sp.member) ? people.find((p) => p.id === sp.member) : undefined
    if (!chosen) {
      return (
        <main className="mx-auto max-w-md px-4 py-8">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="text-xl font-bold text-brand-700">برنامه‌ی کدام عضو؟</h1>
            <Link href="/dashboard" className="text-sm text-brand-600 underline">
              بازگشت
            </Link>
          </div>
          {people.length === 0 ? (
            <p className="rounded-2xl bg-white p-5 text-sm ring-1 ring-brand-200">
              عضوی برای نمایش ندارید. ارتباط و مجوز «مشاهده برنامه و وظایف» را در صفحه‌ی معرف و بالاسری مسئول بررسی کنید.
            </p>
          ) : (
            <div className="space-y-2">
              {people.map((p) => (
                <Link
                  key={p.id}
                  href={`/commitments?member=${p.id}`}
                  className="block rounded-2xl bg-white p-4 ring-1 ring-brand-200 hover:bg-brand-50"
                >
                  {p.full_name}
                </Link>
              ))}
            </div>
          )}
        </main>
      )
    }
    memberId = chosen.id
    memberName = chosen.full_name
  }

  const isOwn = memberId === user.id

  let canManage = isAdmin
  let canCancel = isAdmin
  if (!isAdmin && !isOwn) {
    const { data: a } = await supabase
      .from('supervisor_assignments')
      .select('can_manage_commitments, can_cancel_commitments')
      .eq('member_id', memberId)
      .eq('supervisor_id', user.id)
      .is('ended_at', null)
      .maybeSingle()
    canManage = Boolean(a?.can_manage_commitments)
    canCancel = Boolean(a?.can_cancel_commitments)
  }

  const { data: plan } = await supabase
    .from('weekly_plans')
    .select('id')
    .eq('member_id', memberId)
    .eq('week_start', week)
    .maybeSingle()

  let commitments: Commitment[] = []
  let reports: Report[] = []
  if (plan) {
    const { data: cs } = await supabase
      .from('commitments')
      .select(
        'id, title, description, start_date, due_date, priority, category, expected_minutes, status, status_updated_at'
      )
      .eq('plan_id', plan.id)
      .order('due_date')
      .order('created_at')
    commitments = (cs ?? []) as Commitment[]
    if (commitments.length > 0) {
      const { data: rs } = await supabase
        .from('commitment_reports')
        .select('id, commitment_id, kind, status_after, note, created_at')
        .in('commitment_id', commitments.map((c) => c.id))
        .order('created_at', { ascending: false })
      reports = (rs ?? []) as Report[]
    }
  }

  const href = (w: string) =>
    isMemberRole ? `/commitments?week=${w}` : `/commitments?member=${memberId}&week=${w}`
  const currentWeek = weekStartOf(today)

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">برنامه‌ی {isOwn ? 'من' : memberName}</h1>
        <Link href={isMemberRole ? '/dashboard' : '/commitments'} className="text-sm text-brand-600 underline">
          بازگشت
        </Link>
      </div>

      <div className="mb-2 flex items-center justify-between rounded-2xl bg-white p-3 text-sm ring-1 ring-brand-200">
        <Link href={href(addDays(week, -7))} className="text-brand-700 underline">
          هفته‌ی قبل
        </Link>
        <p className="font-medium">{weekLabel(week)}</p>
        <Link href={href(addDays(week, 7))} className="text-brand-700 underline">
          هفته‌ی بعد
        </Link>
      </div>
      {week !== currentWeek && (
        <p className="mb-2 text-center text-sm">
          <Link href={href(currentWeek)} className="text-brand-600 underline">
            رفتن به هفته‌ی جاری
          </Link>
        </p>
      )}

      <Board
        key={`${memberId}-${week}`}
        memberId={memberId}
        weekStart={week}
        planId={plan?.id ?? null}
        commitments={commitments}
        reports={reports}
        canManage={canManage}
        canCancel={canCancel}
        isOwn={isOwn}
        today={today}
      />
    </main>
  )
}
