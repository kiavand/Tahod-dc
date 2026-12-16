import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMe } from '@/lib/auth'
import { dateLabel } from '@/lib/dates'
import { dayLabel, minutesOf, timeLabel } from '@/lib/time'
import type { BookingOption } from '@/lib/meetings'
import BookingForm from './booking-form'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ for?: string }>
}) {
  const sp = await searchParams
  const me = await getMe()
  if (!me) redirect('/login')

  const isAdmin = me.role === 'super_admin'
  let memberId = me.id
  let memberName: string | null = null
  if (isAdmin) {
    if (!sp.for || !UUID.test(sp.for)) redirect('/admin/meetings')
    memberId = sp.for
    const { data } = await createAdminClient().from('profiles').select('full_name').eq('id', memberId).maybeSingle()
    memberName = data?.full_name ?? null
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_booking_options', { p_member: memberId })
  const opts = (data ?? []) as BookingOption[]
  const first = opts[0]
  const back = isAdmin ? '/admin/meetings' : '/member'

  let message: string | null = error ? 'دریافت ساعت‌ها ناموفق بود: ' + error.message : null
  if (!message && first) {
    if (first.state === 'no_supervisor') message = 'بالاسری مسئول تعیین نشده است.'
    if (first.state === 'has_meeting') message = 'برای این هفته جلسه‌ای ثبت شده است.'
    if (first.state === 'not_open')
      message = `رزرو از ${dayLabel(first.opens_at)} ساعت ${timeLabel(minutesOf(first.opens_at))} باز می‌شود.`
    if (first.state === 'closed') message = 'مهلت رزرو تمام شده است. با بالاسری مسئول تماس بگیرید.'
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">
          رزرو جلسه{memberName ? ` برای ${memberName}` : ''}
        </h1>
        <Link href={back} className="inline-flex items-center justify-center rounded-xl border border-brand-500 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
          بازگشت
        </Link>
      </div>

      {message ? (
        <p className="rounded-2xl bg-white p-5 text-sm ring-1 ring-brand-200">{message}</p>
      ) : (
        first && (
          <>
            <p className="mb-4 rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
              جلسه‌ی شنبه {dateLabel(first.saturday)}
            </p>
            <BookingForm
              memberId={memberId}
              options={opts}
              closesAt={first.closes_at}
              isAdmin={isAdmin}
            />
          </>
        )
      )}
    </main>
  )
}
