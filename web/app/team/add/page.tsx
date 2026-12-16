import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireResponsible } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { btn } from '@/lib/ui'
import AddMemberForm from './add-member-form'

export default async function AddMemberPage() {
  const me = await requireResponsible()
  if (!me) redirect('/team')

  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name')
    .eq('is_active', true)
    .is('deleted_at', null)
    .or('role.eq.supervisor,also_supervisor.eq.true')
    .neq('id', me.id)
    .order('full_name')

  const candidates = (data ?? []).map((c) => ({ id: c.id as string, full_name: c.full_name as string }))

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">افزودن عضو</h1>
        <Link href="/team" className={btn}>
          بازگشت
        </Link>
      </div>
      <AddMemberForm candidates={candidates} />
    </main>
  )
}
