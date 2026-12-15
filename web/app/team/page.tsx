import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireSupervisor } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import LogoutButton from '../dashboard/logout-button'
import TeamManager, { type Candidate, type TeamMember } from './team-manager'

export default async function TeamPage() {
  const me = await requireSupervisor()
  if (!me) redirect('/dashboard')

  const db = createAdminClient()

  const { data: links } = await db
    .from('supervisor_assignments')
    .select('member_id')
    .eq('supervisor_id', me.id)
    .eq('is_primary', true)
    .is('ended_at', null)
  const memberIds = (links ?? []).map((l) => l.member_id as string)

  let members: TeamMember[] = []
  if (memberIds.length > 0) {
    const { data: profs } = await db
      .from('profiles')
      .select('id, full_name, username, phone, is_active, also_supervisor')
      .in('id', memberIds)
      .is('deleted_at', null)
      .order('full_name')

    const { data: intros } = await db
      .from('supervisor_assignments')
      .select('member_id, supervisor_id')
      .in('member_id', memberIds)
      .eq('is_introducer', true)
      .is('ended_at', null)

    const introIds = Array.from(new Set((intros ?? []).map((i) => i.supervisor_id as string)))
    const names: Record<string, string> = {}
    if (introIds.length > 0) {
      const { data: ip } = await db.from('profiles').select('id, full_name').in('id', introIds)
      for (const p of ip ?? []) names[p.id as string] = p.full_name as string
    }

    members = (profs ?? []).map((p) => {
      const intro = (intros ?? []).find((i) => i.member_id === p.id)
      return {
        id: p.id as string,
        full_name: p.full_name as string,
        username: p.username as string,
        phone: (p.phone as string | null) ?? null,
        is_active: Boolean(p.is_active),
        also_supervisor: Boolean(p.also_supervisor),
        introducer_id: intro ? (intro.supervisor_id as string) : null,
        introducer_name: intro ? (names[intro.supervisor_id as string] ?? null) : null,
      }
    })
  }

  const { data: cands } = await db
    .from('profiles')
    .select('id, full_name')
    .eq('is_active', true)
    .is('deleted_at', null)
    .or('role.eq.supervisor,also_supervisor.eq.true')
    .neq('id', me.id)
    .order('full_name')
  const candidates: Candidate[] = (cands ?? []).map((c) => ({
    id: c.id as string,
    full_name: c.full_name as string,
  }))

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">تیم من</h1>
        <div className="flex items-center gap-3">
          <Link href="/dashboard?switch=1" className="text-sm text-brand-600 underline">
            تغییر حالت ورود
          </Link>
          <LogoutButton />
        </div>
      </div>
      <Link
        href="/team/availability"
        className="mb-6 block rounded-xl bg-brand-700 py-3 text-center font-medium text-white hover:bg-brand-600"
      >
        ساعت‌های آزاد شنبه
      </Link>
      <Link
        href="/team/meetings"
        className="mb-3 block rounded-xl bg-brand-700 py-3 text-center font-medium text-white hover:bg-brand-600"
      >
        جلسه‌های شنبه
      </Link>
      <TeamManager members={members} candidates={candidates} currentId={me.id} />
    </main>
  )
}
