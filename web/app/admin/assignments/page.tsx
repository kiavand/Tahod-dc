import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AssignmentsManager from './assignments-manager'

export default async function AssignmentsPage() {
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
  if (!me || !me.is_active || me.role !== 'super_admin') redirect('/dashboard')

  const { data: people } = await supabase
    .from('profiles')
    .select('id, full_name, username, role')
    .in('role', ['member', 'supervisor'])
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('full_name')

  const { data: assignments } = await supabase
    .from('supervisor_assignments')
    .select(
      'id, member_id, supervisor_id, is_primary, is_introducer, can_view_member, can_view_plans, can_manage_commitments, can_cancel_commitments, can_view_reports, can_manage_meetings, can_view_history'
    )
    .is('ended_at', null)

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">معرف و بالاسری مسئول</h1>
        <Link href="/admin/users" className="inline-flex items-center justify-center rounded-xl border border-brand-500 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
          کاربران
        </Link>
      </div>
      <AssignmentsManager people={people ?? []} assignments={assignments ?? []} />
    </main>
  )
}
