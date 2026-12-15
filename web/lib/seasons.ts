import { fa } from '@/lib/time'

const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})
const NAMES = ['بهار', 'تابستان', 'پاییز', 'زمستان']

export function seasonOf(date: string) {
  const parts = fmt.formatToParts(new Date(date + 'T00:00:00Z'))
  const num = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const y = num('year')
  const m = num('month')
  const idx = Math.floor((m - 1) / 3)
  return { key: y * 4 + idx, label: `${NAMES[idx]} ${fa(y)}` }
}

export type WeekStat = { week_start: string; total: number; done: number }

export function seasonStats(rows: WeekStat[]) {
  const map = new Map<number, { label: string; total: number; done: number }>()
  for (const r of rows) {
    const s = seasonOf(r.week_start)
    const cur = map.get(s.key) ?? { label: s.label, total: 0, done: 0 }
    cur.total += r.total
    cur.done += r.done
    map.set(s.key, cur)
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([, v]) => ({ ...v, percent: v.total ? Math.round((v.done * 100) / v.total) : 0 }))
}
