import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return err('دسترسی مجاز نیست.', 403)

  const { id } = await params
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return err('درخواست نامعتبر است.')

  const db = createAdminClient()
  const { data: target } = await db
    .from('profiles')
    .select('id, is_active, full_name, username, phone, role')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!target) return err('کاربر پیدا نشد.', 404)

  const reason =
    typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim().slice(0, 300)
      : 'تغییر توسط مدیر کل'

  // ---------- بررسی همه‌ی ورودی‌ها پیش از هر تغییر ----------
  const changes: Record<string, string | null> = {}
  let newUsername: string | null = null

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

  if (typeof body.username === 'string') {
    const v = body.username.trim().toLowerCase()
    if (v !== target.username) {
      if (target.role === 'super_admin') return err('نام‌کاربری مدیر کل از اینجا قابل تغییر نیست.')
      if (!/^[a-z0-9_.-]{3,30}$/.test(v))
        return err('نام‌کاربری فقط حروف انگلیسی کوچک، عدد و _ . - (۳ تا ۳۰ کاراکتر) باشد.')
      const { data: dup } = await db
        .from('profiles')
        .select('id')
        .eq('username', v)
        .neq('id', id)
        .maybeSingle()
      if (dup) return err('این نام‌کاربری قبلاً ثبت شده است.')
      changes.username = v
      newUsername = v
    }
  }

  if (typeof body.role === 'string' && body.role !== target.role) {
    if (target.role === 'super_admin') return err('نقش مدیر کل قابل تغییر نیست.')
    if (body.role !== 'member' && body.role !== 'supervisor') return err('نقش نامعتبر است.')

    const [asMember, asPerson, meetingsAsMember, meetingsAsPerson] = await Promise.all([
      db.from('supervisor_assignments').select('id', { count: 'exact', head: true }).eq('member_id', id).is('ended_at', null),
      db.from('supervisor_assignments').select('id', { count: 'exact', head: true }).eq('supervisor_id', id).is('ended_at', null),
      db.from('meetings').select('id', { count: 'exact', head: true }).eq('member_id', id).eq('status', 'scheduled'),
      db.from('meeting_supervisors').select('meeting_id', { count: 'exact', head: true }).eq('supervisor_id', id).eq('is_active', true),
    ])
    const busyCount =
      (asMember.count ?? 0) + (asPerson.count ?? 0) + (meetingsAsMember.count ?? 0) + (meetingsAsPerson.count ?? 0)
    if (busyCount > 0)
      return err('این کاربر ارتباط یا جلسه‌ی فعال دارد. ابتدا ارتباط‌ها را پایان دهید و جلسه‌ها را لغو کنید.')
    changes.role = body.role
  }

  const wantsActive = typeof body.is_active === 'boolean' ? body.is_active : null
  if (wantsActive !== null && wantsActive !== target.is_active && id === admin.id)
    return err('نمی‌توانید حساب خودتان را غیرفعال کنید.')

  const newPassword = typeof body.password === 'string' ? body.password : null
  if (newPassword !== null && (newPassword.length < 8 || newPassword.length > 72))
    return err('رمز عبور باید حداقل ۸ کاراکتر باشد.')

  // ---------- اطلاعات ----------
  if (Object.keys(changes).length > 0) {
    if (newUsername) {
      const { error: emailError } = await db.auth.admin.updateUserById(id, {
        email: `${newUsername}@tahod.local`,
      })
      if (emailError) return err('تغییر نام‌کاربری ناموفق بود: ' + emailError.message, 500)
    }
    const { error: upError } = await db.from('profiles').update(changes).eq('id', id)
    if (upError) {
      if (newUsername) {
        await db.auth.admin.updateUserById(id, { email: `${target.username}@tahod.local` })
      }
      return err('ثبت تغییرات ناموفق بود: ' + upError.message, 500)
    }

    const oldValue: Record<string, unknown> = {}
    for (const key of Object.keys(changes)) oldValue[key] = (target as Record<string, unknown>)[key] ?? null
    await db.from('audit_log').insert({
      actor_id: admin.id,
      action: 'update',
      entity_type: 'profile',
      entity_id: id,
      old_value: oldValue,
      new_value: changes,
      reason,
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
      actor_id: admin.id,
      action: 'update',
      entity_type: 'profile',
      entity_id: id,
      old_value: { is_active: target.is_active },
      new_value: { is_active: wantsActive },
      reason,
    })
  }

  // ---------- رمز ----------
  if (newPassword !== null) {
    const { error: passError } = await db.auth.admin.updateUserById(id, { password: newPassword })
    if (passError) return err('تغییر رمز ناموفق بود: ' + passError.message, 500)

    await db.from('audit_log').insert({
      actor_id: admin.id,
      action: 'reset_password',
      entity_type: 'profile',
      entity_id: id,
      reason,
    })
  }

  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin()
  if (!admin) return err('دسترسی مجاز نیست.', 403)

  const { id } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return err('شناسه نامعتبر است.')
  if (id === admin.id) return err('نمی‌توانید حساب خودتان را حذف کنید.')

  const db = createAdminClient()
  const { error } = await db.rpc('admin_delete_user', { p_user: id, p_admin: admin.id })
  if (error) {
    const m = error.message
    if (m.includes('has_members'))
      return err('این بالاسری هنوز عضو دارد. ابتدا اعضایش را به بالاسری دیگری منتقل کنید یا حذف کنید.')
    if (m.includes('forbidden')) return err('حذف مدیر کل ممکن نیست.')
    if (m.includes('not_found')) return err('کاربر پیدا نشد.', 404)
    return err('حذف ناموفق بود: ' + m, 500)
  }

  const { error: authError } = await db.auth.admin.updateUserById(id, {
    email: `deleted-${id.slice(0, 8)}@tahod.local`,
    ban_duration: '876000h',
  })
  if (authError) {
    return NextResponse.json({ ok: true, warning: 'حساب غیرفعال شد، اما قفل ورود کامل نشد: ' + authError.message })
  }
  return NextResponse.json({ ok: true })
}
