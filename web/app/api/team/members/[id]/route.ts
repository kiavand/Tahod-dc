import { NextResponse } from 'next/server'
import { requireResponsible } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sup = await requireResponsible()
  if (!sup) return err('دسترسی مجاز نیست.', 403)

  const { id } = await params
  if (!UUID.test(id)) return err('شناسه نامعتبر است.')
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return err('درخواست نامعتبر است.')

  const db = createAdminClient()

  // فقط بالاسری مسئول همین عضو
  const { data: link } = await db
    .from('supervisor_assignments')
    .select('id')
    .eq('member_id', id)
    .eq('supervisor_id', sup.id)
    .eq('is_primary', true)
    .is('ended_at', null)
    .maybeSingle()
  if (!link) return err('این عضو در تیم شما نیست.', 404)

  const { data: target } = await db
    .from('profiles')
    .select('id, full_name, phone, also_supervisor, is_active')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!target) return err('کاربر پیدا نشد.', 404)

  // ---------- بررسی همه‌ی ورودی‌ها ----------
  const changes: Record<string, string | boolean | null> = {}

  if (typeof body.full_name === 'string') {
    const v = body.full_name.trim()
    if (v.length < 2 || v.length > 80) return err('نام باید بین ۲ تا ۸۰ حرف باشد.')
    if (v !== target.full_name) changes.full_name = v
  }

  if (typeof body.phone === 'string') {
    const v = body.phone.trim()
    if (v && !/^[0-9+]{7,15}$/.test(v)) return err('شماره تلفن نامعتبر است.')
    const nv = v || null
    if (nv !== target.phone) changes.phone = nv
  }

  if (typeof body.also_supervisor === 'boolean' && body.also_supervisor !== target.also_supervisor) {
    if (!body.also_supervisor) {
      const { count } = await db
        .from('supervisor_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('supervisor_id', id)
        .is('ended_at', null)
      if ((count ?? 0) > 0)
        return err('این فرد هنوز بالاسری یا معرف عضوی است. ابتدا آن ارتباط‌ها را تغییر دهید.')
    }
    changes.also_supervisor = body.also_supervisor
  }

  let newIntro: string | null = null
  if (typeof body.introducer_id === 'string') {
    const wanted = body.introducer_id === 'self' ? sup.id : body.introducer_id
    if (wanted !== sup.id && !UUID.test(wanted)) return err('معرف نامعتبر است.')
    if (wanted === id) return err('عضو نمی‌تواند معرف خودش باشد.')
    if (wanted !== sup.id) {
      const { data: cand } = await db
        .from('profiles')
        .select('id, role, also_supervisor, is_active')
        .eq('id', wanted)
        .is('deleted_at', null)
        .maybeSingle()
      if (!cand || !cand.is_active || (cand.role !== 'supervisor' && !cand.also_supervisor))
        return err('معرف باید بالاسری یا عضوی با نقش بالاسری باشد.')
    }
    newIntro = wanted
  }

  const wantsActive = typeof body.is_active === 'boolean' ? body.is_active : null
  const newPassword = typeof body.password === 'string' ? body.password : null
  if (newPassword !== null && (newPassword.length < 8 || newPassword.length > 72))
    return err('رمز عبور باید حداقل ۸ کاراکتر باشد.')

  // ---------- تغییر معرف ----------
  if (newIntro) {
    const { data: cur } = await db
      .from('supervisor_assignments')
      .select('id, supervisor_id')
      .eq('member_id', id)
      .eq('is_introducer', true)
      .is('ended_at', null)
      .maybeSingle()

    if (!cur || cur.supervisor_id !== newIntro) {
      if (cur) {
        const res =
          cur.id === link.id
            ? await db.from('supervisor_assignments').update({ is_introducer: false }).eq('id', cur.id)
            : await db
                .from('supervisor_assignments')
                .update({ ended_at: new Date().toISOString() })
                .eq('id', cur.id)
        if (res.error) return err('تغییر معرف ناموفق بود.', 500)
      }

      const setRes =
        newIntro === sup.id
          ? await db.from('supervisor_assignments').update({ is_introducer: true }).eq('id', link.id)
          : await db.from('supervisor_assignments').insert({
              member_id: id,
              supervisor_id: newIntro,
              is_primary: false,
              is_introducer: true,
              can_view_member: false,
              can_view_plans: false,
              can_manage_commitments: false,
              can_cancel_commitments: false,
              can_view_reports: false,
              can_manage_meetings: false,
              can_view_history: false,
              created_by: sup.id,
            })

      if (setRes.error) {
        if (cur) {
          if (cur.id === link.id) {
            await db.from('supervisor_assignments').update({ is_introducer: true }).eq('id', cur.id)
          } else {
            await db.from('supervisor_assignments').update({ ended_at: null }).eq('id', cur.id)
          }
        }
        return err('تغییر معرف ناموفق بود: ' + setRes.error.message, 500)
      }

      await db.from('audit_log').insert({
        actor_id: sup.id,
        action: 'update',
        entity_type: 'introducer',
        entity_id: id,
        old_value: { introducer: cur?.supervisor_id ?? null },
        new_value: { introducer: newIntro },
        reason: 'تغییر معرف توسط بالاسری',
      })
    }
  }

  // ---------- اطلاعات ----------
  if (Object.keys(changes).length > 0) {
    const { error: upError } = await db.from('profiles').update(changes).eq('id', id)
    if (upError) return err('ثبت تغییرات ناموفق بود: ' + upError.message, 500)

    const oldValue: Record<string, unknown> = {}
    for (const key of Object.keys(changes)) oldValue[key] = (target as Record<string, unknown>)[key] ?? null
    await db.from('audit_log').insert({
      actor_id: sup.id,
      action: 'update',
      entity_type: 'profile',
      entity_id: id,
      old_value: oldValue,
      new_value: changes,
      reason: 'تغییر توسط بالاسری',
    })
  }

  // ---------- فعال/غیرفعال ----------
  if (wantsActive !== null && wantsActive !== target.is_active) {
    const { error: banError } = await db.auth.admin.updateUserById(id, {
      ban_duration: wantsActive ? 'none' : '876000h',
    })
    if (banError) return err('تغییر وضعیت ناموفق بود: ' + banError.message, 500)
    const { error: activeError } = await db.from('profiles').update({ is_active: wantsActive }).eq('id', id)
    if (activeError) return err('تغییر وضعیت ناموفق بود: ' + activeError.message, 500)
    await db.from('audit_log').insert({
      actor_id: sup.id,
      action: 'update',
      entity_type: 'profile',
      entity_id: id,
      old_value: { is_active: target.is_active },
      new_value: { is_active: wantsActive },
      reason: 'تغییر توسط بالاسری',
    })
  }

  // ---------- رمز ----------
  if (newPassword !== null) {
    const { error: passError } = await db.auth.admin.updateUserById(id, { password: newPassword })
    if (passError) return err('تغییر رمز ناموفق بود: ' + passError.message, 500)
    await db.from('audit_log').insert({
      actor_id: sup.id,
      action: 'reset_password',
      entity_type: 'profile',
      entity_id: id,
      reason: 'تغییر رمز توسط بالاسری',
    })
  }

  return NextResponse.json({ ok: true })
}
