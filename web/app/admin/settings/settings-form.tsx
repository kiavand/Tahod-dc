'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { timeLabel } from '@/lib/time'

const selectCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

const hhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function TimeSelect({
  value,
  onChange,
  allowEmpty,
}: {
  value: string
  onChange: (v: string) => void
  allowEmpty?: boolean
}) {
  const base = Array.from({ length: 48 }, (_, i) => i * 30)
  if (value && !base.includes(toMin(value))) base.push(toMin(value))
  base.sort((a, b) => a - b)
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
      {allowEmpty && <option value="">— ندارد —</option>}
      {base.map((m) => (
        <option key={m} value={hhmm(m)}>
          {timeLabel(m)}
        </option>
      ))}
    </select>
  )
}

const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d)
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : [])
const num = (v: unknown, d: number) => (typeof v === 'number' ? v : d)

function friendly(message: string) {
  if (message.includes('invalid_settings')) return 'مقدارها نامعتبر است. ساعت کاری و دقیقه‌ها را بررسی کنید.'
  if (message.includes('forbidden')) return 'دسترسی مجاز نیست.'
  return 'خطایی رخ داد: ' + message
}

export default function SettingsForm({ values }: { values: Record<string, unknown> }) {
  const router = useRouter()
  const ar = arr(values.avail_reminder_times)
  const tr = arr(values.reminder_times)

  const [deadline, setDeadline] = useState(str(values.avail_deadline_time, '16:30'))
  const [bookClose, setBookClose] = useState(str(values.booking_close_time, '07:00'))
  const [ar1, setAr1] = useState(ar[0] ?? '12:00')
  const [ar2, setAr2] = useState(ar[1] ?? '')
  const [tr1, setTr1] = useState(tr[0] ?? '12:00')
  const [tr2, setTr2] = useState(tr[1] ?? '')
  const [mins, setMins] = useState(String(num(values.meeting_reminder_minutes, 15)))
  const [coord, setCoord] = useState(String(num(values.coordination_reminder_hours, 3)))
  const [ws, setWs] = useState(num(values.work_start_hour, 7))
  const [we, setWe] = useState(num(values.work_end_hour, 24))
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (we <= ws) {
      setMsg({ ok: false, text: 'پایان ساعت کاری باید بعد از شروع باشد.' })
      return
    }
    const m = Number(mins)
    if (!Number.isInteger(m) || m < 5 || m > 120) {
      setMsg({ ok: false, text: 'یادآوری قبل از جلسه باید بین ۵ تا ۱۲۰ دقیقه باشد.' })
      return
    }
    const ch = Number(coord)
    if (!Number.isInteger(ch) || ch < 0 || ch > 12) {
      setMsg({ ok: false, text: 'فاصله‌ی یادآوری هماهنگی باید بین ۰ تا ۱۲ ساعت باشد (۰ یعنی خاموش).' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('save_app_settings', {
      p_values: {
        avail_deadline_time: deadline,
        booking_close_time: bookClose,
        avail_reminder_times: [ar1, ar2].filter(Boolean),
        reminder_times: [tr1, tr2].filter(Boolean),
        meeting_reminder_minutes: m,
        coordination_reminder_hours: Number(coord),
        work_start_hour: ws,
        work_end_hour: we,
      },
    })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: friendly(error.message) })
      return
    }
    setMsg({ ok: true, text: 'تنظیمات ذخیره شد.' })
    router.refresh()
  }

  const hourOptions = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => (
      <option key={h} value={h}>
        {timeLabel(h * 60)}
      </option>
    ))

  const box = 'space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200'

  return (
    <div className="space-y-5">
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

      <section className={box}>
        <h2 className="font-bold text-brand-700">جمعه: ثبت ساعت‌های آزاد</h2>
        <label className="block text-sm">مهلت ثبت (جمعه)</label>
        <TimeSelect value={deadline} onChange={setDeadline} />
        <label className="block text-sm">یادآوری اول (جمعه)</label>
        <TimeSelect value={ar1} onChange={setAr1} />
        <label className="block text-sm">یادآوری دوم (جمعه)</label>
        <TimeSelect value={ar2} onChange={setAr2} allowEmpty />
      </section>

      <section className={box}>
        <h2 className="font-bold text-brand-700">شنبه: رزرو و جلسه</h2>
        <label className="block text-sm">پایان رزرو (شنبه صبح)</label>
        <TimeSelect value={bookClose} onChange={setBookClose} />
        <label className="block text-sm">یادآوری قبل از جلسه (دقیقه)</label>
        <input
          type="number"
          min={5}
          max={120}
          value={mins}
          onChange={(e) => setMins(e.target.value)}
          dir="ltr"
          className={`${selectCls} text-left`}
        />
      </section>

      <section className={box}>
        <h2 className="font-bold text-brand-700">جمعه: یادآوری هماهنگی جلسه</h2>
        <label className="block text-sm">هر چند ساعت یک بار (۰ یعنی خاموش)</label>
        <input
          type="number"
          min={0}
          max={12}
          value={coord}
          onChange={(e) => setCoord(e.target.value)}
          dir="ltr"
          className={`${selectCls} text-left`}
        />
        <p className="text-xs text-brand-600">
          از لحظه‌ای که ساعت‌های بالاسری مسئول ثبت شد، برای هر عضو (و معرفش) که هنوز جلسه ندارد، جمعه به این فاصله
          یادآوری فرستاده می‌شود.
        </p>
      </section>

      <section className={box}>
        <h2 className="font-bold text-brand-700">یادآوری تعهدهای باقی‌مانده (هر روز)</h2>
        <label className="block text-sm">نوبت اول</label>
        <TimeSelect value={tr1} onChange={setTr1} />
        <label className="block text-sm">نوبت دوم</label>
        <TimeSelect value={tr2} onChange={setTr2} allowEmpty />
      </section>

      <section className={box}>
        <h2 className="font-bold text-brand-700">ساعت کاری</h2>
        <label className="block text-sm">شروع</label>
        <select value={ws} onChange={(e) => setWs(Number(e.target.value))} className={selectCls}>
          {hourOptions(0, 23)}
        </select>
        <label className="block text-sm">پایان</label>
        <select value={we} onChange={(e) => setWe(Number(e.target.value))} className={selectCls}>
          {hourOptions(1, 24)}
        </select>
      </section>

      <button
        onClick={save}
        disabled={busy}
        className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
      >
        {busy ? 'لطفاً صبر کنید…' : 'ذخیره تنظیمات'}
      </button>
    </div>
  )
}
