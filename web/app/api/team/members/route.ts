import { NextResponse } from 'next/server'
import { requireResponsible } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req: Request) {
  const sup = await requireResponsible()
  if (!sup) return err('دسترسی مجاز نیست.', 403)

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return err('درخواست نامعتبر است.')

  const fullName = String(body.full_name ?? '').trim()
  const username = String(body.username ?? '').trim().toLowerCase()
  const password = String(body.password ?? '')
  const phone = String(body.phone ?? '').trim()
  const introducerRaw = String(body.introducer_id ?? 'self')
  const level = String(body.level ?? (body.also_supervisor === true ? 'introducer' : 'member'))
  if (level !== 'member' && level !== 'introducer' && level !== 'supervisor') return err('سطح نامعتبر است.')
  const alsoSupervisor = level === 'introducer'
  const newRole = level === 'supervisor' ? 'supervisor' : 'member'

  if (fullName.length < 2 || fullName.length > 80) return err('نام باید بین ۲ تا ۸۰ حرف باشد.')
  if (!/^[a-z0-9_.-]{3,30}$/.test(username))
    return err('نام‌کاربری فقط حروف انگلیسی کوچک، عدد و _ . - (۳ تا ۳۰ کاراکتر) باشد.')
  if (password.length < 8 || password.length > 72) return err('رمز عبور باید حداقل ۸ کاراکتر باشد.')
  if (phone && !/^[0-9+]{7,15}$/.test(phone)) return err('شماره تلفن نامعتبر است.')

  const db = createAdminClient()

  let introducerId = sup.id
  if (introducerRaw !== 'self') {
    if (!UUID.test(introducerRaw)) return err('معرف را انتخاب کنید.')
    const { data: cand } = await db
      .from('profiles')
      .select('id, role, also_supervisor, is_active')
      .eq('id', introducerRaw)
      .is('deleted_at', null)
      .maybeSingle()
    if (!cand || !cand.is_active || (cand.role !== 'supervisor' && !cand.also_supervisor))
      return err('معرف باید بالاسری یا عضوی با نقش بالاسری باشد.')
    introducerId = cand.id
  }

  const { data: created, error: createError } = await db.auth.admin.createUser({
    email: `${username}@tahod.local`,
    password,
    email_confirm: true,
  })
  if (createError || !created.user) {
    const m = createError?.message ?? ''
    if (/already|registered|exists/i.test(m)) return err('این نام‌کاربری قبلاً ثبت شده است.')
    return err('ساخت حساب ناموفق بود: ' + m, 500)
  }
  const memberId = created.user.id

  const cleanup = async () => {
    await db.from('supervisor_assignments').delete().eq('member_id', memberId)
    await db.auth.admin.deleteUser(memberId)
  }

  const { error: profileError } = await db.from('profiles').insert({
    id: memberId,
    full_name: fullName,
    username,
    role: newRole,
    phone: phone || null,
    also_supervisor: alsoSupervisor,
  })
  if (profileError) {
    await cleanup()
    if (profileError.code === '23505') return err('این نام‌کاربری قبلاً ثبت شده است.')
    return err('ثبت پروفایل ناموفق بود: ' + profileError.message, 500)
  }

  const same = introducerId === sup.id
  const { error: respError } = await db.from('supervisor_assignments').insert({
    member_id: memberId,
    supervisor_id: sup.id,
    is_primary: true,
    is_introducer: same,
    can_view_member: true,
    can_view_plans: true,
    can_manage_commitments: true,
    can_cancel_commitments: true,
    can_view_reports: true,
    can_manage_meetings: true,
    can_view_history: true,
    created_by: sup.id,
  })
  if (respError) {
    await cleanup()
    return err('ثبت ارتباط ناموفق بود: ' + respError.message, 500)
  }

  if (!same) {
    const { error: introError } = await db.from('supervisor_assignments').insert({
      member_id: memberId,
      supervisor_id: introducerId,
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
    if (introError) {
      await cleanup()
      return err('ثبت معرف ناموفق بود: ' + introError.message, 500)
    }
  }

  await db.from('audit_log').insert({
    actor_id: sup.id,
    action: 'create',
    entity_type: 'profile',
    entity_id: memberId,
    new_value: { username, role: newRole, also_supervisor: alsoSupervisor, introducer: introducerId },
    reason: 'ایجاد عضو توسط بالاسری',
  })

  return NextResponse.json({ id: memberId })
}
