import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe, isSupervisorCapable } from '@/lib/auth'
import LogoutButton from './logout-button'
import ModeButtons from './mode-buttons'
import AdminSummary from './admin-summary'

const linkCls =
  'mb-3 block rounded-xl bg-brand-700 py-3 text-center font-medium text-white hover:bg-brand-600'

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ switch?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const me = await getMe()
  if (!me) {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-brand-200">
          <p className="mb-4">حساب شما هنوز فعال نشده است. لطفاً با مدیر کل یا بالاسری خود تماس بگیرید.</p>
          <LogoutButton />
        </div>
      </main>
    )
  }

  if (me.role === 'super_admin') {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-brand-200">
          <h1 className="mb-1 text-xl font-bold text-brand-700">سلام، {me.full_name}</h1>
          <p className="mb-6 text-sm text-brand-600">نقش شما: مدیر کل</p>
          <AdminSummary />
          <Link href="/admin/users" className={linkCls}>
            مدیریت کاربران
          </Link>
          <Link href="/admin/assignments" className={linkCls}>
            معرف و بالاسری مسئول
          </Link>
          <Link href="/admin/availability" className={linkCls}>
            ساعت‌های آزاد شنبه
          </Link>
          <Link href="/admin/meetings" className={linkCls}>
            جلسه‌های شنبه
          </Link>
          <Link href="/admin/tasks" className={linkCls}>
            تعهدها
          </Link>
          <Link href="/admin/settings" className={linkCls}>
            تنظیمات
          </Link>
          <LogoutButton />
        </div>
      </main>
    )
  }

  const { count } = await supabase
    .from('supervisor_assignments')
    .select('id', { count: 'exact', head: true })
    .eq('member_id', me.id)
    .eq('is_primary', true)
    .is('ended_at', null)

  const memberMode = me.role === 'member' || (count ?? 0) > 0
  const teamMode = isSupervisorCapable(me)

  if (!sp.switch) {
    const saved = (await cookies()).get('tahod_mode')?.value
    if (saved === 'member' && memberMode) redirect('/member')
    if (saved === 'team' && teamMode) redirect('/team')
    if (me.role !== 'member' && teamMode && !memberMode) redirect('/team')
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl bg-white p-6 ring-1 ring-brand-200">
        <h1 className="mb-1 text-xl font-bold text-brand-700">سلام، {me.full_name}</h1>
        <p className="mb-6 text-sm text-brand-600">به عنوان چه کسی وارد می‌شوید؟</p>
        <ModeButtons memberEnabled={memberMode} teamEnabled={teamMode} />
        <LogoutButton />
      </div>
    </main>
  )
}
