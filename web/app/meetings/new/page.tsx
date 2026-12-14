import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BookingForm from './booking-form'

export default async function NewMeetingPage() {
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
  const isMember = me.role === 'member'
  let members: { id: string; name: string }[] = []

  if (isMember) {
    members = [{ id: user.id, name: me.full_name }]
  } else {
    let q = supabase
      .from('supervisor_assignments')
      .select('member_id')
      .eq('is_primary', true)
      .is('ended_at', null)
    if (!isAdmin) q = q.eq('supervisor_id', user.id).eq('can_manage_meetings', true)
    const { data: asg } = await q
    const ids = (asg ?? []).map((a) => a.member_id)
    if (ids.length > 0) {
      const { data: people } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', ids)
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('full_name')
      members = (people ?? []).map((p) => ({ id: p.id, name: p.full_name }))
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">رزرو جلسه</h1>
        <Link href="/meetings" className="text-sm text-brand-600 underline">
          جلسه‌ها
        </Link>
      </div>
      {members.length === 0 ? (
        <p className="rounded-2xl bg-white p-5 text-sm ring-1 ring-brand-200">
          عضوی برای رزرو جلسه پیدا نشد. ارتباط بالاسری مسئول و مجوز مدیریت جلسه را بررسی کنید.
        </p>
      ) : (
        <BookingForm members={members} isManager={!isMember} />
      )}
    </main>
  )
}
