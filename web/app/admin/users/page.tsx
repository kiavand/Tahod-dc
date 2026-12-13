import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import UsersManager from './users-manager'

export default async function UsersPage() {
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

  const { data: users } = await supabase
    .from('profiles')
    .select('id, full_name, username, role, phone, is_active')
    .is('deleted_at', null)
    .order('created_at', { ascending: true })

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">مدیریت کاربران</h1>
        <Link href="/admin/assignments" className="text-sm text-brand-600 underline">
          معرف و بالاسری مسئول
        </Link>
        <Link href="/dashboard" className="text-sm text-brand-600 underline">
          بازگشت
        </Link>
      </div>
      <UsersManager users={users ?? []} currentId={user.id} />
    </main>
  )
}
