import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import SettingsForm from './settings-form'

export default async function SettingsPage() {
  const admin = await requireAdmin()
  if (!admin) redirect('/dashboard')

  const supabase = await createClient()
  const { data } = await supabase.from('app_settings').select('key, value')
  const values: Record<string, unknown> = {}
  for (const r of data ?? []) values[r.key as string] = r.value

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold text-brand-700">تنظیمات</h1>
        <Link href="/dashboard" className="text-sm text-brand-600 underline">
          بازگشت
        </Link>
      </div>
      <SettingsForm values={values} />
    </main>
  )
}
