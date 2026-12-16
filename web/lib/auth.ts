import { createClient } from '@/lib/supabase/server'

export type Me = {
  id: string
  full_name: string
  role: string
  also_supervisor: boolean
}

export async function getMe(): Promise<Me | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: p } = await supabase
    .from('profiles')
    .select('full_name, role, is_active, also_supervisor')
    .eq('id', user.id)
    .maybeSingle()
  if (!p || !p.is_active) return null

  return { id: user.id, full_name: p.full_name, role: p.role, also_supervisor: Boolean(p.also_supervisor) }
}

export const isSupervisorCapable = (m: Me) => m.role === 'supervisor' || m.also_supervisor

export async function requireAdmin(): Promise<{ id: string } | null> {
  const me = await getMe()
  if (!me || me.role !== 'super_admin') return null
  return { id: me.id }
}

export async function requireSupervisor(): Promise<Me | null> {
  const me = await getMe()
  if (!me || !isSupervisorCapable(me)) return null
  return me
}

export async function requireResponsible(): Promise<Me | null> {
  const me = await getMe()
  if (!me || me.role !== 'supervisor') return null
  return me
}
