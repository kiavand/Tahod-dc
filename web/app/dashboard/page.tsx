import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LogoutButton from './logout-button'

const roleLabels: Record<string, string> = {
  super_admin: 'مدیر کل',
  supervisor: 'بالاسری',
  member: 'عضو',
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, is_active')
    .eq('id', user.id)
    .maybeSingle()

  if (!profile || !profile.is_active) {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-brand-200">
          <p className="mb-4">حساب شما هنوز فعال نشده است. لطفاً با مدیر کل تماس بگیرید.</p>
          <LogoutButton />
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl bg-white p-6 ring-1 ring-brand-200">
        <h1 className="mb-1 text-xl font-bold text-brand-700">سلام، {profile.full_name}</h1>
        <p className="mb-6 text-sm text-brand-600">نقش شما: {roleLabels[profile.role] ?? profile.role}</p>
        {profile.role === 'super_admin' && (
          <Link
            href="/admin/users"
            className="mb-4 block rounded-xl bg-brand-700 py-3 text-center font-medium text-white hover:bg-brand-600"
          >
            مدیریت کاربران
          </Link>
        )}
        <LogoutButton />
      </div>
    </main>
  )
}
