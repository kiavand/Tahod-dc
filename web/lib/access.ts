import { createAdminClient } from '@/lib/supabase/admin'
import type { Me } from '@/lib/auth'

export type MemberAccess = {
  kind: 'admin' | 'responsible' | 'introducer'
  canManage: boolean // ویرایش و حذف تعهد
  canAdd: boolean // افزودن تعهد
  canReports: boolean // درصد فصلی
  canSettings: boolean // ویرایش اطلاعات عضو (فقط بالاسری مسئول)
}

export async function getMemberAccess(me: Me, memberId: string): Promise<MemberAccess | null> {
  if (me.role === 'super_admin') {
    return { kind: 'admin', canManage: true, canAdd: true, canReports: true, canSettings: false }
  }
  const { data } = await createAdminClient()
    .from('supervisor_assignments')
    .select('is_primary, is_introducer, can_view_plans, can_manage_commitments, can_view_reports')
    .eq('member_id', memberId)
    .eq('supervisor_id', me.id)
    .is('ended_at', null)
  const rows = data ?? []

  const resp = rows.find((r) => r.is_primary)
  if (resp) {
    if (!resp.can_view_plans) return null
    return {
      kind: 'responsible',
      canManage: Boolean(resp.can_manage_commitments),
      canAdd: Boolean(resp.can_manage_commitments),
      canReports: Boolean(resp.can_view_reports),
      canSettings: me.role === 'supervisor',
    }
  }
  if (rows.some((r) => r.is_introducer)) {
    return { kind: 'introducer', canManage: false, canAdd: false, canReports: false, canSettings: false }
  }
  return null
}
