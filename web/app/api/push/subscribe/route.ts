import { NextResponse } from 'next/server'
import { getMe } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })

export async function POST(req: Request) {
  const me = await getMe()
  if (!me) return err('وارد نشده‌اید.', 401)

  const b = (await req.json().catch(() => null)) as {
    endpoint?: unknown
    keys?: { p256dh?: unknown; auth?: unknown }
  } | null
  const endpoint = typeof b?.endpoint === 'string' ? b.endpoint : ''
  const p256dh = typeof b?.keys?.p256dh === 'string' ? b.keys.p256dh : ''
  const auth = typeof b?.keys?.auth === 'string' ? b.keys.auth : ''
  if (!endpoint.startsWith('https://') || endpoint.length > 800) return err('اشتراک نامعتبر است.')
  if (!p256dh || !auth || p256dh.length > 200 || auth.length > 100) return err('اشتراک نامعتبر است.')

  const { error } = await createAdminClient()
    .from('push_subscriptions')
    .upsert(
      {
        user_id: me.id,
        endpoint,
        p256dh,
        auth,
        user_agent: (req.headers.get('user-agent') ?? '').slice(0, 200),
      },
      { onConflict: 'endpoint' }
    )
  if (error) return err('ثبت اشتراک ناموفق بود: ' + error.message, 500)
  return NextResponse.json({ ok: true })
}
