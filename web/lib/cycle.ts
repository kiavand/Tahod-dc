import type { SupabaseClient } from '@supabase/supabase-js'

export type Cycle = {
  saturday: string
  is_open: boolean
  deadline: string
  booking_closes: string
}

export async function getCycle(supabase: SupabaseClient): Promise<Cycle | null> {
  const { data } = await supabase.rpc('cycle_info')
  const row = Array.isArray(data) ? data[0] : data
  return (row as Cycle | undefined) ?? null
}

export async function getWorkHours(supabase: SupabaseClient): Promise<{ start: number; end: number }> {
  const { data } = await supabase
    .from('app_settings')
    .select('key, value')
    .in('key', ['work_start_hour', 'work_end_hour'])
  let start = 7
  let end = 24
  for (const r of data ?? []) {
    if (r.key === 'work_start_hour') start = Number(r.value)
    if (r.key === 'work_end_hour') end = Number(r.value)
  }
  return { start, end }
}
