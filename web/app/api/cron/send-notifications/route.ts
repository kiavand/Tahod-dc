import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { configurePush, sendPush, type Sub } from '@/lib/push'
import { buildMessage } from '@/lib/notify-text'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 30

type Row = { id: string; user_id: string; kind: string; payload: Record<string, unknown> | null; attempts: number }

function same(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || !same(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  if (!configurePush()) return NextResponse.json({ error: 'push_not_configured' }, { status: 500 })

  const db = createAdminClient()
  const { data, error } = await db.rpc('claim_notifications', { p_limit: 50 })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const rows = (data ?? []) as Row[]
  if (rows.length === 0) return NextResponse.json({ claimed: 0 })

  const userIds = Array.from(new Set(rows.map((r) => r.user_id)))
  const { data: subRows } = await db
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth')
    .in('user_id', userIds)
  const byUser = new Map<string, Sub[]>()
  for (const s of (subRows ?? []) as (Sub & { user_id: string })[]) {
    const list = byUser.get(s.user_id) ?? []
    list.push(s)
    byUser.set(s.user_id, list)
  }

  const stats = { sent: 0, skipped: 0, failed: 0, retry: 0 }

  async function handle(r: Row) {
    const subs = byUser.get(r.user_id) ?? []
    if (subs.length === 0) {
      await db.from('notifications').update({ status: 'skipped', error: 'no_subscription' }).eq('id', r.id)
      stats.skipped++
      return
    }
    const msg = buildMessage(r.kind, r.payload ?? {})
    const payload = { title: msg.title, body: msg.body, url: msg.url, tag: r.kind }
    const ttl = r.kind === 'meeting_reminder' ? 600 : 3600
    const results = await Promise.allSettled(subs.map((s) => sendPush(s, payload, ttl)))

    let ok = 0
    let lastErr = ''
    const dead: string[] = []
    results.forEach((res, i) => {
      if (res.status === 'fulfilled') ok++
      else {
        const e = res.reason as { statusCode?: number; message?: string }
        lastErr = `${e.statusCode ?? ''} ${e.message ?? ''}`.trim()
        if (e.statusCode === 404 || e.statusCode === 410) dead.push(subs[i].id)
      }
    })
    if (dead.length) await db.from('push_subscriptions').delete().in('id', dead)

    if (ok > 0) {
      await db.from('notifications').update({ status: 'sent', sent_at: new Date().toISOString(), error: null }).eq('id', r.id)
      stats.sent++
    } else if (dead.length === subs.length) {
      await db.from('notifications').update({ status: 'skipped', error: 'subscription_expired' }).eq('id', r.id)
      stats.skipped++
    } else if (r.attempts >= 3) {
      await db.from('notifications').update({ status: 'failed', error: lastErr.slice(0, 300) }).eq('id', r.id)
      stats.failed++
    } else {
      await db.from('notifications').update({ error: lastErr.slice(0, 300) }).eq('id', r.id)
      stats.retry++
    }
  }

  for (let i = 0; i < rows.length; i += 10) {
    await Promise.all(rows.slice(i, i + 10).map(handle))
  }
  return NextResponse.json({ claimed: rows.length, ...stats })
}
