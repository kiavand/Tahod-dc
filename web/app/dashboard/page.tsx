import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LogoutButton from './logout-button'

const roleLabels: Record<string, string> = {
  super_admin: 'مدیر کل',
  supervisor: 'بالاسری',
  member: 'عضو',
}

const linkCls =
  'mb-3 block rounded-xl bg-brand-700 py-3 text-center font-medium text-white hover:bg-brand-600'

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

  const { count: introCount } = await supabase
    .from('supervisor_assignments')
    .select('id', { count: 'exact', head: true })
    .eq('supervisor_id', user.id)
    .eq('is_introducer', true)
    .is('ended_at', null)

  const isAdmin = profile.role === 'super_admin'
  const hasCalendar = profile.role === 'supervisor' || (introCount ?? 0) > 0

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl bg-white p-6 ring-1 ring-brand-200">
        <h1 className="mb-1 text-xl font-bold text-brand-700">سلام، {profile.full_name}</h1>
        <p className="mb-6 text-sm text-brand-600">نقش شما: {roleLabels[profile.role] ?? profile.role}</p>

        <Link href="/meetings" className={linkCls}>
          جلسه‌ها
        </Link>
        <Link href="/meetings/new" className={linkCls}>
          رزرو جلسه
        </Link>
        <Link href="/commitments" className={linkCls}>
          برنامه و تعهدات
        </Link>

        {isAdmin && (
          <>
            <Link href="/admin/users" className={linkCls}>
              مدیریت کاربران
            </Link>
            <Link href="/admin/assignments" className={linkCls}>
              معرف و بالاسری مسئول
            </Link>
            <Link href="/calendar" className={linkCls}>
              تقویم‌ها
            </Link>
          </>
        )}
        {!isAdmin && hasCalendar && (
          <Link href="/calendar" className={linkCls}>
            تقویم من
          </Link>
        )}

        <LogoutButton />
      </div>
    </main>
  )
}
