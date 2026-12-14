const FA = '۰۱۲۳۴۵۶۷۸۹'
export const fa = (v: number | string) => String(v).replace(/\d/g, (d) => FA[Number(d)])

// ساعت بدون AM/PM: صبح، ظهر، بعدازظهر، شب
export function timeLabel(min: number) {
  const h = Math.floor(min / 60) % 24
  const m = min % 60
  let period = 'شب'
  let h12 = h
  if (h >= 5 && h < 12) period = 'صبح'
  else if (h === 12) period = 'ظهر'
  else if (h >= 13 && h < 18) {
    period = 'بعدازظهر'
    h12 = h - 12
  } else if (h >= 18) h12 = h - 12
  else if (h === 0) h12 = 12
  return `${fa(h12)}:${fa(String(m).padStart(2, '0'))} ${period}`
}

const hmFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const dayKeyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' })
const dayLabelFmt = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

export function minutesOf(iso: string) {
  const [h, m] = hmFmt.format(new Date(iso)).split(':').map(Number)
  return h * 60 + m
}
export const dayKey = (iso: string) => dayKeyFmt.format(new Date(iso))
export const dayLabel = (iso: string) => dayLabelFmt.format(new Date(iso))
export const timeRange = (a: string, b: string) => `${timeLabel(minutesOf(a))} تا ${timeLabel(minutesOf(b))}`

export function tehranToday() {
  return dayKeyFmt.format(new Date())
}
export function addDays(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function groupByDay<T extends { slot_start: string }>(items: T[]) {
  const groups: { key: string; label: string; items: T[] }[] = []
  for (const it of items) {
    const key = dayKey(it.slot_start)
    let g = groups.find((x) => x.key === key)
    if (!g) {
      g = { key, label: dayLabel(it.slot_start), items: [] }
      groups.push(g)
    }
    g.items.push(it)
  }
  return groups
}
