import { NextResponse } from 'next/server'
import { getMe } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { configurePush, sendPush, type Sub } from '@/lib/push'

export const runtime = 'nodejs'

export async function POST() {
  const me = await getMe()
  if (!me) return NextResponse.json({ error: 'وارد نشده‌اید.' }, { status: 401 })
  if (!configurePush())
    return NextResponse.json(
      { error: 'کلیدهای اعلان روی سرور تنظیم نشده است (VAPID و SITE_URL در Vercel).' },
      { status: 500 }
    )

  const db = createAdminClient()
  const { data } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', me.id)
  const subs = (data ?? []) as Sub[]
  if (subs.length === 0) return NextResponse.json({ error: 'روی این دستگاه اعلان فعال نشده است.' }, { status: 400 })

  const results = await Promise.allSettled(
    subs.map((s) =>
      sendPush(
        s,
        {
          title: 'تعهد و برنامه‌ریزی',
          body: 'این یک اعلان آزمایشی است. اگر آن را می‌بینید، اعلان‌ها کار می‌کنند.',
          url: '/dashboard',
          tag: 'test',
        },
        300
      )
    )
  )
  const dead: string[] = []
  let ok = 0
  let lastError = ''
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') ok++
    else {
      const e = r.reason as { statusCode?: number; message?: string }
      lastError = `${e.statusCode ?? ''} ${e.message ?? ''}`.trim()
      if (e.statusCode === 404 || e.statusCode === 410) dead.push(subs[i].id)
    }
  })
  if (dead.length) await db.from('push_subscriptions').delete().in('id', dead)

  return NextResponse.json({ sent: ok, failed: subs.length - ok, lastError: lastError.slice(0, 200) })
}
