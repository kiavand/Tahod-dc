import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'

const err = (text: string, status = 400) => NextResponse.json({ error: text }, { status })

export async function POST(req: Request) {
  const admin = await requireAdmin()
  if (!admin) return err('دسترسی مجاز نیست.', 403)

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return err('درخواست نامعتبر است.')

  const fullName = String(body.full_name ?? '').trim()
  const username = String(body.username ?? '').trim().toLowerCase()
  const password = String(body.password ?? '')
  const role = String(body.role ?? '')
  const phone = String(body.phone ?? '').trim()

  if (fullName.length < 2 || fullName.length > 80) return err('نام باید بین ۲ تا ۸۰ حرف باشد.')
  if (!/^[a-z0-9_.-]{3,30}$/.test(username))
    return err('نام‌کاربری فقط حروف انگلیسی کوچک، عدد و _ . - (۳ تا ۳۰ کاراکتر) باشد.')
  if (password.length < 8 || password.length > 72) return err('رمز عبور باید حداقل ۸ کاراکتر باشد.')
  if (role !== 'member' && role !== 'supervisor') return err('نقش نامعتبر است.')
  if (phone && !/^[0-9+]{7,15}$/.test(phone)) return err('شماره تلفن نامعتبر است.')

  const db = createAdminClient()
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

  const { error: profileError } = await db.from('profiles').insert({
    id: created.user.id,
    full_name: fullName,
    username,
    role,
    phone: phone || null,
  })

  if (profileError) {
    await db.auth.admin.deleteUser(created.user.id)
    if (profileError.code === '23505') return err('این نام‌کاربری قبلاً ثبت شده است.')
    return err('ثبت پروفایل ناموفق بود: ' + profileError.message, 500)
  }

  await db.from('audit_log').insert({
    actor_id: admin.id,
    action: 'create',
    entity_type: 'profile',
    entity_id: created.user.id,
    new_value: { username, role, full_name: fullName },
    reason: 'ایجاد کاربر توسط مدیر کل',
  })

  return NextResponse.json({ id: created.user.id })
}
