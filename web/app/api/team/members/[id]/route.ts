import { NextResponse } from 'next/server'
import { getMe } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { levelChanges } from '@/lib/levels'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getMe()
  if (!me || (me.role !== 'supervisor' && me.role !== 'super_admin')) return err('دسترسی مجاز نیست.', 403)
  const isAdmin = me.role === 'super_admin'
  const who = isAdmin ? 'مدیر کل' : 'بالاسری'

  const { id } = await params
  if (!UUID.test(id)) return err('شناسه نامعتبر است.')
  if (id === me.id) return err('این صفحه برای حساب خودتان نیست.')
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return err('درخواست نامعتبر است.')

  const db = createAdminClient()

  let linkId: string | null = null
  if (!isAdmin) {
    const { data: link } = await db
      .from('supervisor_assignments')
      .select('id')
      .eq('member_id', id)
      .eq('supervisor_id', me.id)
      .eq('is_primary', true)
      .is('ended_at', null)
      .maybeSingle()
    if (!link) return err('این عضو در تیم شما نیست.', 404)
    linkId = link.id as string
  }

  const { data: target } = await db
    .from('profiles')
    .select('id, full_name, phone, role, also_supervisor, is_active, meeting_without_introducer')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!target) return err('کاربر پیدا نشد.', 404)
  if (target.role === 'super_admin') return err('حساب مدیر کل از اینجا قابل تغییر نیست.')

  // ---------- بررسی همه‌ی ورودی‌ها پیش از هر تغییر ----------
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

  if (typeof body.level === 'string') {
    const lv = await levelChanges(
      db,
      { id, role: target.role as string, also_supervisor: Boolean(target.also_supervisor) },
      body.level
    )
    if ('error' in lv) return err(lv.error)
    Object.assign(changes, lv.changes)
  }

  if (typeof body.without_introducer === 'boolean') {
    if (body.without_introducer !== Boolean(target.meeting_without_introducer)) {
      changes.meeting_without_introducer = body.without_introducer
    }
  }

  let newIntro: string | null = null
  if (typeof body.introducer_id === 'string' && !isAdmin) {
    const wanted = body.introducer_id === 'self' ? me.id : body.introducer_id
    if (wanted !== me.id && !UUID.test(wanted)) return err('معرف نامعتبر است.')
    if (wanted === id) return err('عضو نمی‌تواند معرف خودش باشد.')
    if (wanted !== me.id) {
      const { data: cand } = await db
        .from('profiles')
        .select('id, role, also_supervisor, is_active')
        .eq('id', wanted)
        .is('deleted_at', null)
        .maybeSingle()
      if (!cand || !cand.is_active || (cand.role !== 'supervisor' && !cand.also_supervisor))
        return err('معرف باید بالاسری یا معرف باشد.')
    }
    newIntro = wanted
  }

  const wantsActive = typeof body.is_active === 'boolean' ? body.is_active : null
  const newPassword = typeof body.password === 'string' ? body.password : null
  if (newPassword !== null && (newPassword.length < 8 || newPassword.length > 72))
    return err('رمز عبور باید حداقل ۸ کاراکتر باشد.')

  // ---------- تغییر معرف ----------
  if (newIntro && linkId) {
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
          cur.id === linkId
            ? await db.from('supervisor_assignments').update({ is_introducer: false }).eq('id', cur.id)
            : await db
                .from('supervisor_assignments')
                .update({ ended_at: new Date().toISOString() })
                .eq('id', cur.id)
        if (res.error) return err('تغییر معرف ناموفق بود.', 500)
      }

      const setRes =
        newIntro === me.id
          ? await db.from('supervisor_assignments').update({ is_introducer: true }).eq('id', linkId)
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
              created_by: me.id,
            })

      if (setRes.error) {
        if (cur) {
          if (cur.id === linkId) {
            await db.from('supervisor_assignments').update({ is_introducer: true }).eq('id', cur.id)
          } else {
            await db.from('supervisor_assignments').update({ ended_at: null }).eq('id', cur.id)
          }
        }
        return err('تغییر معرف ناموفق بود: ' + setRes.error.message, 500)
      }

      await db.from('audit_log').insert({
        actor_id: me.id,
        action: 'update',
        entity_type: 'introducer',
        entity_id: id,
        old_value: { introducer: cur?.supervisor_id ?? null },
        new_value: { introducer: newIntro },
        reason: `تغییر معرف توسط ${who}`,
      })
    }
  }

  // ---------- اطلاعات و سطح ----------
  if (Object.keys(changes).length > 0) {
    const { error: upError } = await db.from('profiles').update(changes).eq('id', id)
    if (upError) return err('ثبت تغییرات ناموفق بود: ' + upError.message, 500)

    const oldValue: Record<string, unknown> = {}
    for (const key of Object.keys(changes)) oldValue[key] = (target as Record<string, unknown>)[key] ?? null
    await db.from('audit_log').insert({
      actor_id: me.id,
      action: 'update',
      entity_type: 'profile',
      entity_id: id,
      old_value: oldValue,
      new_value: changes,
      reason: `تغییر توسط ${who}`,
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
      actor_id: me.id,
      action: 'update',
      entity_type: 'profile',
      entity_id: id,
      old_value: { is_active: target.is_active },
      new_value: { is_active: wantsActive },
      reason: `تغییر توسط ${who}`,
    })
  }

  // ---------- رمز ----------
  if (newPassword !== null) {
    const { error: passError } = await db.auth.admin.updateUserById(id, { password: newPassword })
    if (passError) return err('تغییر رمز ناموفق بود: ' + passError.message, 500)
    await db.from('audit_log').insert({
      actor_id: me.id,
      action: 'reset_password',
      entity_type: 'profile',
      entity_id: id,
      reason: `تغییر رمز توسط ${who}`,
    })
  }

  return NextResponse.json({ ok: true })
}
