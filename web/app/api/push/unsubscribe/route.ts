import { NextResponse } from 'next/server'
import { getMe } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST(req: Request) {
  const me = await getMe()
  if (!me) return NextResponse.json({ error: 'وارد نشده‌اید.' }, { status: 401 })
  const b = (await req.json().catch(() => null)) as { endpoint?: unknown } | null
  const endpoint = typeof b?.endpoint === 'string' ? b.endpoint : ''
  if (!endpoint) return NextResponse.json({ error: 'نامعتبر.' }, { status: 400 })
  await createAdminClient().from('push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', me.id)
  return NextResponse.json({ ok: true })
}
