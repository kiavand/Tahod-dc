import { addDays } from '@/lib/time'

// هفته از شنبه شروع می‌شود
export function weekStartOf(date: string) {
  const dow = new Date(date + 'T00:00:00Z').getUTCDay() // ۰ = یکشنبه ... ۶ = شنبه
  return addDays(date, -((dow + 1) % 7))
}

const dateFmt = new Intl.DateTimeFormat('fa-IR', { timeZone: 'UTC', day: 'numeric', month: 'long' })

export const dateLabel = (d: string) => dateFmt.format(new Date(d + 'T00:00:00Z'))
export const weekLabel = (start: string) => `از ${dateLabel(start)} تا ${dateLabel(addDays(start, 6))}`
export const isValidDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))
