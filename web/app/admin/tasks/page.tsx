import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

export default async function AdminTasksPage() {
  const admin = await requireAdmin()
  if (!admin) redirect('/dashboard')

  const { data } = await createAdminClient()
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'member')
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('full_name')

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">تعهدهای کدام عضو؟</h1>
        <Link href="/dashboard" className="inline-flex items-center justify-center rounded-xl border border-brand-500 bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
          بازگشت
        </Link>
      </div>
      <div className="space-y-2">
        {(data ?? []).length === 0 && <p className="text-sm text-brand-600">عضوی وجود ندارد.</p>}
        {(data ?? []).map((p) => (
          <Link
            key={p.id as string}
            href={`/tasks/${p.id}`}
            className="block rounded-2xl bg-white p-4 ring-1 ring-brand-200 hover:bg-brand-50"
          >
            {p.full_name as string}
          </Link>
        ))}
      </div>
    </main>
  )
}
