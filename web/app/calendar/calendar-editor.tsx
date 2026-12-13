'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Range = { start: number; end: number; layout: number[] }
type Rule = { weekday: number; start_time: string; end_time: string; layout: number[] | null }
type Slot = { slot_start: string; slot_end: string; closed: boolean; booked: boolean }

const DAYS = [
  { wd: 6, label: 'شنبه' },
  { wd: 0, label: 'یکشنبه' },
  { wd: 1, label: 'دوشنبه' },
  { wd: 2, label: 'سه‌شنبه' },
  { wd: 3, label: 'چهارشنبه' },
  { wd: 4, label: 'پنجشنبه' },
  { wd: 5, label: 'جمعه' },
]

const DURS = [
  { v: 60, l: '۱ ساعت' },
  { v: 90, l: '۱٫۵ ساعت' },
  { v: 120, l: '۲ ساعت' },
]

// ۰۵:۰۰ تا ۲۳:۳۰ با گام نیم‌ساعت
const TIME_OPTIONS: number[] = Array.from({ length: 38 }, (_, i) => 300 + i * 30)

const FA = '۰۱۲۳۴۵۶۷۸۹'
const fa = (v: number | string) => String(v).replace(/\d/g, (d) => FA[Number(d)])

function timeLabel(min: number) {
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

const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const toHHMM = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

function slotsOf(r: Range) {
  const out: { s: number; e: number; idx: number }[] = []
  let t = r.start
  for (let i = 0; i < 24; i++) {
    const d = r.layout[i] ?? 60
    if (t + d > r.end) break
    out.push({ s: t, e: t + d, idx: i })
    t += d
  }
  return out
}

const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' })
const dayLabel = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const hm = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
function minutesOf(iso: string) {
  const [h, m] = hm.format(new Date(iso)).split(':').map(Number)
  return h * 60 + m
}

const selectCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

function friendly(message: string) {
  if (message.includes('forbidden')) return 'دسترسی مجاز نیست.'
  if (message.includes('overlapping_ranges')) return 'بازه‌های یک روز نباید هم‌پوشانی داشته باشند.'
  if (message.includes('range_too_short')) return 'هر بازه باید حداقل یک ساعت باشد.'
  if (message.includes('invalid_range')) return 'ساعت‌های بازه نامعتبر است.'
  if (message.includes('invalid_layout')) return 'مدت جلسه‌ها نامعتبر است.'
  if (message.includes('slot_booked')) return 'این ساعت رزرو شده و قابل بستن نیست.'
  if (message.includes('invalid_slot')) return 'این ساعت دیگر در تقویم نیست. صفحه را تازه کنید.'
  if (message.includes('invalid_user')) return 'کاربر نامعتبر است.'
  return 'خطایی رخ داد: ' + message
}

export default function CalendarEditor({
  userId,
  initialRules,
  slots,
}: {
  userId: string
  initialRules: Rule[]
  slots: Slot[]
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [ranges, setRanges] = useState<Record<number, Range[]>>(() => {
    const g: Record<number, Range[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }
    for (const r of initialRules) {
      g[r.weekday].push({ start: toMin(r.start_time), end: toMin(r.end_time), layout: r.layout ?? [] })
    }
    return g
  })
  const [shown, setShown] = useState<number[]>(() => {
    const s = new Set<number>([6])
    initialRules.forEach((r) => s.add(r.weekday))
    return Array.from(s)
  })

  const hiddenDays = DAYS.filter((d) => !shown.includes(d.wd))

  function patchRange(wd: number, i: number, patch: Partial<Range>) {
    setRanges((prev) => ({
      ...prev,
      [wd]: prev[wd].map((r, idx) => (idx === i ? { ...r, ...patch } : r)),
    }))
  }
  function addRange(wd: number) {
    setRanges((prev) => ({ ...prev, [wd]: [...prev[wd], { start: 720, end: 1380, layout: [] }] }))
  }
  function removeRange(wd: number, i: number) {
    setRanges((prev) => ({ ...prev, [wd]: prev[wd].filter((_, idx) => idx !== i) }))
  }
  function setDuration(wd: number, ri: number, si: number, d: number) {
    setRanges((prev) => ({
      ...prev,
      [wd]: prev[wd].map((r, idx) => {
        if (idx !== ri) return r
        const l = [...r.layout]
        while (l.length <= si) l.push(60)
        l[si] = d
        return { ...r, layout: l }
      }),
    }))
  }
  function removeDay(wd: number) {
    setRanges((prev) => ({ ...prev, [wd]: [] }))
    setShown((prev) => prev.filter((x) => x !== wd))
  }

  async function saveRules() {
    const flat: { weekday: number; start: string; end: string; layout: number[] }[] = []
    for (const { wd } of DAYS) {
      for (const r of ranges[wd]) {
        const sl = slotsOf(r)
        if (sl.length === 0) {
          setMsg({ ok: false, text: 'هر بازه باید حداقل یک ساعت باشد.' })
          return
        }
        flat.push({ weekday: wd, start: toHHMM(r.start), end: toHHMM(r.end), layout: sl.map((x) => x.e - x.s) })
      }
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('save_weekly_availability', { p_user: userId, p_rules: flat })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: friendly(error.message) })
      return
    }
    setMsg({ ok: true, text: 'ساعت‌ها ذخیره شد.' })
    router.refresh()
  }

  async function toggleSlot(s: Slot) {
    if (s.booked) return
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('set_slot_closed', {
      p_user: userId,
      p_start: s.slot_start,
      p_end: s.slot_end,
      p_closed: !s.closed,
    })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: friendly(error.message) })
      return
    }
    router.refresh()
  }

  const groups: { key: string; label: string; slots: Slot[] }[] = []
  for (const s of slots) {
    const d = new Date(s.slot_start)
    const key = dayKey.format(d)
    let g = groups.find((x) => x.key === key)
    if (!g) {
      g = { key, label: dayLabel.format(d), slots: [] }
      groups.push(g)
    }
    g.slots.push(s)
  }

  return (
    <div className="space-y-6">
      {msg && (
        <p
          role="alert"
          className={`rounded-lg px-3 py-2 text-sm ${
            msg.ok ? 'bg-brand-100 text-brand-900' : 'bg-red-50 text-red-700'
          }`}
        >
          {msg.text}
        </p>
      )}

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
        <h2 className="font-bold text-brand-700">ساعت‌های آزاد هفتگی</h2>
        <p className="text-xs text-brand-600">
          بازه‌ی آزاد را بگذارید تا به جلسه‌های یک‌ساعته تقسیم شود. مدت هر جلسه را می‌توانید ۱٫۵ یا ۲ ساعت
          کنید؛ جلسه‌های بعدی جابه‌جا می‌شوند و اگر آخری جا نشد حذف می‌شود.
        </p>

        {DAYS.filter((d) => shown.includes(d.wd)).map(({ wd, label }) => (
          <div key={wd} className="rounded-xl bg-brand-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-medium">{label}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => addRange(wd)}
                  className="rounded-lg border border-brand-500 px-2.5 py-1 text-xs text-brand-700 hover:bg-brand-100"
                >
                  افزودن بازه
                </button>
                {wd !== 6 && (
                  <button
                    type="button"
                    onClick={() => removeDay(wd)}
                    className="rounded-lg border border-red-300 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                  >
                    حذف روز
                  </button>
                )}
              </div>
            </div>

            {ranges[wd].length === 0 && <p className="text-xs text-brand-600">بدون ساعت آزاد</p>}

            <div className="space-y-3">
              {ranges[wd].map((r, i) => (
                <div key={i} className="rounded-xl bg-white p-3 ring-1 ring-brand-200">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 text-sm">از</span>
                    <select
                      value={r.start}
                      onChange={(e) => patchRange(wd, i, { start: Number(e.target.value) })}
                      className={selectCls}
                    >
                      {TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {timeLabel(t)}
                        </option>
                      ))}
                    </select>
                    <span className="shrink-0 text-sm">تا</span>
                    <select
                      value={r.end}
                      onChange={(e) => patchRange(wd, i, { end: Number(e.target.value) })}
                      className={selectCls}
                    >
                      {TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {timeLabel(t)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeRange(wd, i)}
                      aria-label="حذف بازه"
                      className="shrink-0 rounded-lg border border-red-300 px-2.5 py-2 text-sm text-red-700 hover:bg-red-50"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {slotsOf(r).length === 0 && (
                      <p className="text-xs text-red-700">بازه باید حداقل یک ساعت باشد.</p>
                    )}
                    {slotsOf(r).map((s) => (
                      <div
                        key={s.idx}
                        className="flex items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm"
                      >
                        <span>
                          {timeLabel(s.s)} تا {timeLabel(s.e)}
                        </span>
                        <select
                          value={s.e - s.s}
                          onChange={(e) => setDuration(wd, i, s.idx, Number(e.target.value))}
                          className="rounded-lg border border-brand-200 bg-white px-2 py-1"
                        >
                          {DURS.map((d) => (
                            <option key={d.v} value={d.v}>
                              {d.l}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {hiddenDays.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const wd = Number(e.target.value)
              if (Number.isNaN(wd)) return
              setShown((prev) => [...prev, wd])
            }}
            className={selectCls}
          >
            <option value="" disabled>
              افزودن روز دیگر…
            </option>
            {hiddenDays.map((d) => (
              <option key={d.wd} value={d.wd}>
                {d.label}
              </option>
            ))}
          </select>
        )}

        <button
          onClick={saveRules}
          disabled={busy}
          className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {busy ? 'لطفاً صبر کنید…' : 'ذخیره ساعت‌ها'}
        </button>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
        <h2 className="font-bold text-brand-700">جلسه‌های پیش‌رو (بستن و بازکردن)</h2>
        <p className="text-xs text-brand-600">
          روی یک جلسه بزنید تا فقط برای همان روز بسته یا دوباره باز شود. این فهرست بعد از «ذخیره ساعت‌ها» به‌روز
          می‌شود.
        </p>
        {groups.length === 0 && <p className="text-sm text-brand-600">جلسه‌ای در ۴ هفته‌ی آینده نیست.</p>}
        {groups.map((g) => (
          <div key={g.key} className="rounded-xl bg-brand-50 p-3">
            <p className="mb-2 text-sm font-medium">{g.label}</p>
            <div className="flex flex-wrap gap-2">
              {g.slots.map((s) => (
                <button
                  key={s.slot_start}
                  type="button"
                  onClick={() => toggleSlot(s)}
                  disabled={busy || s.booked}
                  className={`rounded-lg px-3 py-1.5 text-sm ring-1 disabled:opacity-60 ${
                    s.booked
                      ? 'bg-brand-200 ring-brand-500'
                      : s.closed
                        ? 'bg-red-50 text-red-700 line-through ring-red-300'
                        : 'bg-white ring-brand-200 hover:bg-brand-100'
                  }`}
                >
                  {timeLabel(minutesOf(s.slot_start))} تا {timeLabel(minutesOf(s.slot_end))}
                  {s.booked ? ' · رزرو شده' : s.closed ? ' · بسته' : ''}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
