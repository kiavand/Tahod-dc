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
    .select('id, is_active')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!target) return err('کاربر پیدا نشد.', 404)

  const reason =
    typeof body.reason === 'string' && body.reason.trim()
      ? body.reason.trim().slice(0, 300)
      : 'تغییر توسط مدیر کل'

  if (typeof body.is_active === 'boolean' && body.is_active !== target.is_active) {
    if (id === admin.id) return err('نمی‌توانید حساب خودتان را غیرفعال کنید.')

    const { error: banError } = await db.auth.admin.updateUserById(id, {
      ban_duration: body.is_active ? 'none' : '876000h',
    })
    if (banError) return err('تغییر وضعیت ناموفق بود: ' + banError.message, 500)

    const { error: upError } = await db
      .from('profiles')
      .update({ is_active: body.is_active })
      .eq('id', id)
    if (upError) return err('تغییر وضعیت ناموفق بود: ' + upError.message, 500)

    await db.from('audit_log').insert({
      actor_id: admin.id,
      action: 'update',
      entity_type: 'profile',
      entity_id: id,
      old_value: { is_active: target.is_active },
      new_value: { is_active: body.is_active },
      reason,
    })
  }

  if (typeof body.password === 'string') {
    if (body.password.length < 8 || body.password.length > 72)
      return err('رمز عبور باید حداقل ۸ کاراکتر باشد.')

    const { error: passError } = await db.auth.admin.updateUserById(id, { password: body.password })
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
