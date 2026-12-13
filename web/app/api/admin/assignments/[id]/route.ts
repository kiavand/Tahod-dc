import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })

const PERMS = [
  'can_view_member',
  'can_view_plans',
  'can_manage_commitments',
  'can_cancel_commitments',
  'can_view_reports',
  'can_manage_meetings',
  'can_view_history',
] as const

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return err('دسترسی مجاز نیست.', 403)

  const { id } = await params
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return err('درخواست نامعتبر است.')

  const db = createAdminClient()
  const { data: current } = await db
    .from('supervisor_assignments')
    .select('*')
    .eq('id', id)
    .is('ended_at', null)
    .maybeSingle()
  if (!current) return err('ارتباط پیدا نشد یا پایان یافته است.', 404)

  const reason =
    typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim().slice(0, 300)
      : 'تغییر توسط مدیر کل'

  const update: Record<string, boolean | string> = {}

  if (body.permissions && typeof body.permissions === 'object') {
    if (current.is_introducer)
      return err('معرف فقط زمان جلسه را می‌بیند و مجوزهایش قابل تغییر نیست.')
    const perms = body.permissions as Record<string, unknown>
    for (const key of PERMS) {
      if (typeof perms[key] === 'boolean') update[key] = perms[key] as boolean
    }
  }

  if (body.end === true) update.ended_at = new Date().toISOString()
  if (Object.keys(update).length === 0) return err('تغییری برای ثبت نیست.')

  const { error: upError } = await db.from('supervisor_assignments').update(update).eq('id', id)
  if (upError) return err('ثبت تغییر ناموفق بود: ' + upError.message, 500)

  const oldValue: Record<string, unknown> = {}
  for (const key of Object.keys(update)) oldValue[key] = (current as Record<string, unknown>)[key] ?? null

  await db.from('audit_log').insert({
    actor_id: admin.id,
    action: body.end === true ? 'end' : 'update',
    entity_type: 'supervisor_assignment',
    entity_id: id,
    old_value: oldValue,
    new_value: update,
    reason,
  })

  return NextResponse.json({ ok: true })
}
