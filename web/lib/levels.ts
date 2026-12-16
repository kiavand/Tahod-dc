import type { SupabaseClient } from '@supabase/supabase-js'

export type Level = 'member' | 'introducer' | 'supervisor'

export const levelOf = (p: { role: string; also_supervisor: boolean }): Level =>
  p.role === 'supervisor' ? 'supervisor' : p.also_supervisor ? 'introducer' : 'member'

const rank: Record<Level, number> = { member: 0, introducer: 1, supervisor: 2 }

export async function levelChanges(
  db: SupabaseClient,
  target: { id: string; role: string; also_supervisor: boolean },
  wanted: string
): Promise<{ error: string } | { changes: Record<string, string | boolean> }> {
  if (wanted !== 'member' && wanted !== 'introducer' && wanted !== 'supervisor') {
    return { error: 'سطح نامعتبر است.' }
  }
  if (target.role === 'super_admin') return { error: 'سطح مدیر کل قابل تغییر نیست.' }

  const current = levelOf(target)
  if (wanted === current) return { changes: {} }

  if (rank[wanted] < rank[current]) {
    if (current === 'supervisor') {
      const { count } = await db
        .from('supervisor_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('supervisor_id', target.id)
        .eq('is_primary', true)
        .is('ended_at', null)
      if ((count ?? 0) > 0)
        return { error: 'این بالاسری هنوز عضو دارد. ابتدا اعضایش را به بالاسری دیگری منتقل کنید.' }
    }
    if (wanted === 'member') {
      const { count } = await db
        .from('supervisor_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('supervisor_id', target.id)
        .is('ended_at', null)
      if ((count ?? 0) > 0)
        return { error: 'این فرد هنوز معرف عضوی است. ابتدا معرف آن عضو را عوض کنید.' }
    }
  }

  if (wanted === 'supervisor') return { changes: { role: 'supervisor', also_supervisor: false } }
  if (wanted === 'introducer') return { changes: { role: 'member', also_supervisor: true } }
  return { changes: { role: 'member', also_supervisor: false } }
}
