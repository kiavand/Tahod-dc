import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return err('دسترسی مجاز نیست.', 403)

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return err('درخواست نامعتبر است.')

  const memberId = String(body.member_id ?? '')
  const personId = String(body.person_id ?? '')
  const kind = String(body.kind ?? '')
  if (!UUID.test(memberId) || !UUID.test(personId)) return err('عضو و فرد را انتخاب کنید.')
  if (kind !== 'responsible' && kind !== 'introducer') return err('نوع ارتباط نامعتبر است.')
  if (memberId === personId) return err('عضو نمی‌تواند با خودش ارتباط داشته باشد.')

  const db = createAdminClient()
  const { data: people } = await db
    .from('profiles')
    .select('id, role, is_active')
    .in('id', [memberId, personId])
    .is('deleted_at', null)

  const member = people?.find((p) => p.id === memberId)
  const person = people?.find((p) => p.id === personId)
  if (!member || member.role !== 'member' || !member.is_active) return err('عضو معتبر و فعال انتخاب کنید.')
  if (!person || !person.is_active) return err('فرد معتبر و فعال انتخاب کنید.')
  if (kind === 'responsible' && person.role !== 'supervisor')
    return err('بالاسری مسئول باید نقش بالاسری داشته باشد.')
  if (kind === 'introducer' && person.role !== 'supervisor' && person.role !== 'member')
    return err('معرف باید عضو یا بالاسری باشد.')

  const { data: existing } = await db
    .from('supervisor_assignments')
    .select('id')
    .eq('member_id', memberId)
    .eq('supervisor_id', personId)
    .is('ended_at', null)
    .maybeSingle()
  if (existing)
    return err('این فرد هم‌اکنون با این عضو ارتباط فعال دارد. ابتدا ارتباط قبلی را پایان دهید.')

  const slot = kind === 'responsible' ? 'is_primary' : 'is_introducer'
  const { data: old } = await db
    .from('supervisor_assignments')
    .select('id, supervisor_id')
    .eq('member_id', memberId)
    .eq(slot, true)
    .is('ended_at', null)
    .maybeSingle()

  if (old) {
    const { error: endError } = await db
      .from('supervisor_assignments')
      .update({ ended_at: new Date().toISOString() })
      .eq('id', old.id)
    if (endError) return err('پایان ارتباط قبلی ناموفق بود.', 500)
    await db.from('audit_log').insert({
      actor_id: admin.id,
      action: 'end',
      entity_type: 'supervisor_assignment',
      entity_id: old.id,
      old_value: { supervisor_id: old.supervisor_id, kind },
      reason: 'جایگزینی توسط مدیر کل',
    })
  }

  const allOn = kind === 'responsible'
  const { data: created, error: insertError } = await db
    .from('supervisor_assignments')
    .insert({
      member_id: memberId,
      supervisor_id: personId,
      is_primary: kind === 'responsible',
      is_introducer: kind === 'introducer',
      can_view_member: allOn,
      can_view_plans: allOn,
      can_manage_commitments: allOn,
      can_cancel_commitments: allOn,
      can_view_reports: allOn,
      can_manage_meetings: allOn,
      can_view_history: allOn,
      created_by: admin.id,
    })
    .select('id')
    .single()

  if (insertError || !created) {
    if (old) await db.from('supervisor_assignments').update({ ended_at: null }).eq('id', old.id)
    return err('ثبت ارتباط ناموفق بود: ' + (insertError?.message ?? ''), 500)
  }

  await db.from('audit_log').insert({
    actor_id: admin.id,
    action: 'create',
    entity_type: 'supervisor_assignment',
    entity_id: created.id,
    new_value: { member_id: memberId, person_id: personId, kind },
    reason: 'ایجاد ارتباط توسط مدیر کل',
  })

  return NextResponse.json({ id: created.id })
}
