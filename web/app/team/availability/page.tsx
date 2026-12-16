import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireResponsible } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getCycle, getWorkHours } from '@/lib/cycle'
import { dayLabel, minutesOf, timeLabel } from '@/lib/time'
import { dateLabel } from '@/lib/dates'
import { btn } from '@/lib/ui'
import AvailabilityEditor from '@/components/availability-editor'

export default async function AvailabilityPage() {
  const me = await requireResponsible()
  if (!me) redirect('/dashboard')

  const supabase = await createClient()
  const cycle = await getCycle(supabase)
  if (!cycle) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          دریافت اطلاعات هفته ناموفق بود. صفحه را تازه کنید.
        </p>
      </main>
    )
  }

  const work = await getWorkHours(supabase)

  let allowed: number[] | null = null
  if (me.role !== 'supervisor') {
    const { data: ah } = await supabase.rpc('introducer_allowed_hours', {
      p_user: me.id,
      p_day: cycle.saturday,
    })
    allowed = ((ah ?? []) as number[]).map(Number)
  }

  const { data: hrs } = await supabase
    .from('free_hours')
    .select('hour')
    .eq('user_id', me.id)
    .eq('day', cycle.saturday)
  const { data: sub } = await supabase
    .from('availability_submissions')
    .select('submitted_at')
    .eq('user_id', me.id)
    .eq('day', cycle.saturday)
    .maybeSingle()

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">ساعت‌های آزاد شنبه</h1>
        <Link href="/team" className={btn}>
          بازگشت
        </Link>
      </div>

      <div className="mb-4 space-y-1 rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
        <p className="font-medium">شنبه {dateLabel(cycle.saturday)}</p>
        <p>
          مهلت ثبت: {dayLabel(cycle.deadline)} ساعت {timeLabel(minutesOf(cycle.deadline))}
        </p>
        <p className={sub ? 'text-brand-700' : 'text-red-700'}>
          {sub ? 'ساعت‌های شما ثبت شده است.' : 'هنوز ثبت نکرده‌اید.'}
        </p>
        {!cycle.is_open && (
          <p className="text-red-700">مهلت ثبت تمام شده است. ثبت برای شنبه‌ی بعد از یکشنبه باز می‌شود.</p>
        )}
      </div>

      <AvailabilityEditor
        key={cycle.saturday}
        userId={me.id}
        day={cycle.saturday}
        initialHours={(hrs ?? []).map((h) => Number(h.hour))}
        canEdit={cycle.is_open}
        workStart={work.start}
        workEnd={work.end}
        allowedHours={allowed}
      />
    </main>
  )
}
