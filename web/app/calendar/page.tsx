import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import CalendarEditor from './calendar-editor'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const roleLabels: Record<string, string> = {
  super_admin: 'مدیر کل',
  supervisor: 'بالاسری',
  member: 'عضو',
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ for?: string }>
}) {
  const { for: forId } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: me } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .maybeSingle()
  if (!me || !me.is_active) redirect('/dashboard')
  const isAdmin = me.role === 'super_admin'

  let targetId = user.id
  let targetName = ''

  if (isAdmin) {
    if (!forId || !UUID.test(forId)) {
      const { data: people } = await supabase
        .from('profiles')
        .select('id, full_name, role')
        .in('role', ['supervisor', 'member'])
        .eq('is_active', true)
        .is('deleted_at', null)
        .order('full_name')
      return (
        <main className="mx-auto max-w-md px-4 py-8">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="text-xl font-bold text-brand-700">تقویم چه کسی؟</h1>
            <Link href="/dashboard" className="text-sm text-brand-600 underline">
              بازگشت
            </Link>
          </div>
          <div className="space-y-2">
            {(people ?? []).map((p) => (
              <Link
                key={p.id}
                href={`/calendar?for=${p.id}`}
                className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-brand-200 hover:bg-brand-50"
              >
                <span>{p.full_name}</span>
                <span className="text-sm text-brand-600">{roleLabels[p.role] ?? p.role}</span>
              </Link>
            ))}
          </div>
        </main>
      )
    }
    const { data: t } = await supabase
      .from('profiles')
      .select('id, full_name')
      .eq('id', forId)
      .eq('is_active', true)
      .is('deleted_at', null)
      .maybeSingle()
    if (!t) redirect('/calendar')
    targetId = t.id
    targetName = t.full_name
  } else {
    const { count } = await supabase
      .from('supervisor_assignments')
      .select('id', { count: 'exact', head: true })
      .eq('supervisor_id', user.id)
      .eq('is_introducer', true)
      .is('ended_at', null)
    if (me.role !== 'supervisor' && (count ?? 0) === 0) redirect('/dashboard')
    const { data: self } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
    targetName = self?.full_name ?? ''
  }

  const { data: rules } = await supabase
    .from('availability_rules')
    .select('weekday, start_time, end_time, layout')
    .eq('supervisor_id', targetId)
    .eq('is_active', true)
    .order('weekday')
    .order('start_time')

  const { data: slots } = await supabase.rpc('get_upcoming_slots', { p_user: targetId, p_days: 28 })

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">تقویم {isAdmin ? targetName : 'من'}</h1>
        <Link href={isAdmin ? '/calendar' : '/dashboard'} className="text-sm text-brand-600 underline">
          بازگشت
        </Link>
      </div>
      <CalendarEditor key={targetId} userId={targetId} initialRules={rules ?? []} slots={slots ?? []} />
    </main>
  )
}
