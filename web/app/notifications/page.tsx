import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/auth'
import { buildMessage } from '@/lib/notify-text'
import { btn } from '@/lib/ui'

const timeFmt = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export default async function NotificationsPage() {
  const me = await getMe()
  if (!me) redirect('/login')

  const supabase = await createClient()
  const { data } = await supabase
    .from('notifications')
    .select('id, kind, payload, created_at')
    .eq('user_id', me.id)
    .order('created_at', { ascending: false })
    .limit(40)

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-brand-700">پیام‌ها</h1>
        <Link href="/dashboard" className={btn}>
          بازگشت
        </Link>
      </div>
      <div className="space-y-3">
        {(data ?? []).length === 0 && <p className="text-sm text-brand-600">هنوز پیامی ندارید.</p>}
        {(data ?? []).map((n) => {
          const m = buildMessage(n.kind as string, (n.payload ?? {}) as Record<string, unknown>)
          return (
            <div key={n.id as string} className="rounded-2xl bg-white p-4 ring-1 ring-brand-200">
              <p className="text-xs text-brand-600">{timeFmt.format(new Date(n.created_at as string))}</p>
              <p className="font-medium">{m.title}</p>
              <p className="whitespace-pre-line text-sm">{m.body}</p>
            </div>
          )
        })}
      </div>
    </main>
  )
}
