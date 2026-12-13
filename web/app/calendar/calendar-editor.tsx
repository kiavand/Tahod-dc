'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Range = { start: string; end: string }
type Rule = { weekday: number; start_time: string; end_time: string }
type Block = { id: string; start_at: string; end_at: string; kind: string; reason: string | null }

const DAYS: { wd: number; label: string }[] = [
  { wd: 6, label: 'شنبه' },
  { wd: 0, label: 'یکشنبه' },
  { wd: 1, label: 'دوشنبه' },
  { wd: 2, label: 'سه‌شنبه' },
  { wd: 3, label: 'چهارشنبه' },
  { wd: 4, label: 'پنجشنبه' },
  { wd: 5, label: 'جمعه' },
]

const fmt = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

function friendly(message: string) {
  if (message.includes('forbidden')) return 'دسترسی مجاز نیست.'
  if (message.includes('overlapping_ranges')) return 'بازه‌های یک روز نباید هم‌پوشانی داشته باشند.'
  if (message.includes('invalid_range')) return 'ساعت پایان باید بعد از شروع باشد.'
  if (message.includes('invalid_user')) return 'کاربر نامعتبر است.'
  return 'خطایی رخ داد: ' + message
}

export default function CalendarEditor({
  userId,
  initialRules,
  blocks,
}: {
  userId: string
  initialRules: Rule[]
  blocks: Block[]
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [rules, setRules] = useState<Record<number, Range[]>>(() => {
    const g: Record<number, Range[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }
    for (const r of initialRules) {
      g[r.weekday].push({ start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) })
    }
    return g
  })

  function updateRange(wd: number, i: number, patch: Partial<Range>) {
    setRules((prev) => ({
      ...prev,
      [wd]: prev[wd].map((r, idx) => (idx === i ? { ...r, ...patch } : r)),
    }))
  }
  function addRange(wd: number) {
    setRules((prev) => ({ ...prev, [wd]: [...prev[wd], { start: '09:00', end: '12:00' }] }))
  }
  function removeRange(wd: number, i: number) {
    setRules((prev) => ({ ...prev, [wd]: prev[wd].filter((_, idx) => idx !== i) }))
  }

  async function saveRules() {
    const flat: { weekday: number; start: string; end: string }[] = []
    for (const { wd } of DAYS) {
      for (const r of rules[wd]) {
        if (!r.start || !r.end || r.end <= r.start) {
          setMsg({ ok: false, text: 'در هر بازه ساعت پایان باید بعد از شروع باشد.' })
          return
        }
        flat.push({ weekday: wd, start: r.start, end: r.end })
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
    setMsg({ ok: true, text: 'ساعت‌های آزاد ذخیره شد.' })
    router.refresh()
  }

  async function addBlock(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const d = new FormData(form)
    const start = String(d.get('start') ?? '')
    const end = String(d.get('end') ?? '')
    if (!start || !end || end <= start) {
      setMsg({ ok: false, text: 'ساعت پایان باید بعد از شروع باشد.' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('add_availability_block', {
      p_user: userId,
      p_start: start,
      p_end: end,
      p_kind: String(d.get('kind') ?? 'block'),
      p_reason: String(d.get('reason') ?? ''),
    })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: friendly(error.message) })
      return
    }
    setMsg({ ok: true, text: 'ثبت شد. جلسه‌های قبلاً ثبت‌شده در این بازه لغو نمی‌شوند.' })
    form.reset()
    router.refresh()
  }

  async function removeBlock(id: string) {
    if (!window.confirm('این مورد حذف شود؟')) return
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('delete_availability_block', { p_id: id })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: friendly(error.message) })
      return
    }
    setMsg({ ok: true, text: 'حذف شد.' })
    router.refresh()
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
          جلسه‌ها ۶۰ دقیقه‌ای و پشت‌سرهم‌اند. بازه‌ی ۰۹:۰۰ تا ۱۲:۰۰ سه جلسه (۹، ۱۰ و ۱۱) می‌دهد.
        </p>
        {DAYS.map(({ wd, label }) => (
          <div key={wd} className="rounded-xl bg-brand-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium">{label}</p>
              <button
                type="button"
                onClick={() => addRange(wd)}
                className="rounded-lg border border-brand-500 px-2.5 py-1 text-xs text-brand-700 hover:bg-brand-100"
              >
                افزودن بازه
              </button>
            </div>
            {rules[wd].length === 0 && <p className="text-xs text-brand-600">بدون ساعت آزاد</p>}
            <div className="space-y-2">
              {rules[wd].map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="time"
                    value={r.start}
                    onChange={(e) => updateRange(wd, i, { start: e.target.value })}
                    dir="ltr"
                    className={inputCls}
                  />
                  <span className="text-sm">تا</span>
                  <input
                    type="time"
                    value={r.end}
                    onChange={(e) => updateRange(wd, i, { end: e.target.value })}
                    dir="ltr"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => removeRange(wd, i)}
                    aria-label="حذف بازه"
                    className="shrink-0 rounded-lg border border-red-300 px-2.5 py-2 text-sm text-red-700 hover:bg-red-50"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
        <button
          onClick={saveRules}
          disabled={busy}
          className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {busy ? 'لطفاً صبر کنید…' : 'ذخیره ساعت‌های آزاد'}
        </button>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
        <h2 className="font-bold text-brand-700">مسدودی و مرخصی</h2>
        <form onSubmit={addBlock} className="space-y-2">
          <select name="kind" defaultValue="block" className={inputCls}>
            <option value="block">مسدودی ساعت</option>
            <option value="leave">مرخصی یا عدم دسترسی</option>
          </select>
          <label className="block text-xs text-brand-600">شروع (به وقت ایران)</label>
          <input type="datetime-local" name="start" required dir="ltr" className={inputCls} />
          <label className="block text-xs text-brand-600">پایان (به وقت ایران)</label>
          <input type="datetime-local" name="end" required dir="ltr" className={inputCls} />
          <input name="reason" placeholder="توضیح (اختیاری)" className={inputCls} />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl border border-brand-500 py-2.5 text-brand-700 hover:bg-brand-100 disabled:opacity-60"
          >
            ثبت
          </button>
        </form>

        <div className="space-y-2">
          {blocks.length === 0 && <p className="text-sm text-brand-600">مسدودی یا مرخصی آینده‌ای ثبت نشده است.</p>}
          {blocks.map((b) => (
            <div key={b.id} className="flex items-start justify-between gap-2 rounded-xl bg-brand-50 p-3 text-sm">
              <div>
                <p className="font-medium">{b.kind === 'leave' ? 'مرخصی' : 'مسدودی'}</p>
                <p>از {fmt.format(new Date(b.start_at))}</p>
                <p>تا {fmt.format(new Date(b.end_at))}</p>
                {b.reason && <p className="text-brand-600">{b.reason}</p>}
              </div>
              <button
                onClick={() => removeBlock(b.id)}
                disabled={busy}
                className="rounded-xl border border-red-300 px-3 py-1.5 text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                حذف
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
