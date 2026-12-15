'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { timeLabel } from '@/lib/time'

const selectCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

function friendly(message: string) {
  if (message.includes('registration_closed')) return 'مهلت ثبت تمام شده است.'
  if (message.includes('forbidden')) return 'دسترسی مجاز نیست.'
  if (message.includes('invalid_day')) return 'این روز دیگر قابل ثبت نیست. صفحه را تازه کنید.'
  if (message.includes('invalid_hours')) return 'ساعت‌های انتخاب‌شده خارج از ساعت کاری است.'
  if (message.includes('invalid_user')) return 'این کاربر نقش بالاسری یا معرف ندارد.'
  return 'خطایی رخ داد: ' + message
}

export default function AvailabilityEditor({
  userId,
  day,
  initialHours,
  canEdit,
  workStart,
  workEnd,
}: {
  userId: string
  day: string
  initialHours: number[]
  canEdit: boolean
  workStart: number
  workEnd: number
}) {
  const router = useRouter()
  const [hours, setHours] = useState<number[]>(initialHours)
  const [from, setFrom] = useState(workStart)
  const [to, setTo] = useState(workEnd)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const all = Array.from({ length: Math.max(workEnd - workStart, 0) }, (_, i) => workStart + i)

  function toggle(h: number) {
    if (!canEdit) return
    setHours((prev) => (prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h].sort((a, b) => a - b)))
  }

  function fillRange() {
    if (to <= from) {
      setMsg({ ok: false, text: 'ساعت پایان باید بعد از شروع باشد.' })
      return
    }
    setMsg(null)
    setHours(all.filter((h) => h >= from && h < to))
  }

  async function save() {
    if (hours.length === 0 && !window.confirm('هیچ ساعتی انتخاب نشده است؛ یعنی شنبه آزاد نیستید. ادامه می‌دهید؟')) return
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('save_my_availability', {
      p_user: userId,
      p_day: day,
      p_hours: hours,
    })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: friendly(error.message) })
      return
    }
    setMsg({ ok: true, text: `ذخیره شد: ${hours.length.toLocaleString('fa-IR')} ساعت آزاد ثبت شد.` })
    router.refresh()
  }

  return (
    <div className="space-y-4">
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

      {canEdit && (
        <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
          <h2 className="font-bold text-brand-700">پر کردن سریع بازه</h2>
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm">از</span>
            <select value={from} onChange={(e) => setFrom(Number(e.target.value))} className={selectCls}>
              {all.map((h) => (
                <option key={h} value={h}>
                  {timeLabel(h * 60)}
                </option>
              ))}
            </select>
            <span className="shrink-0 text-sm">تا</span>
            <select value={to} onChange={(e) => setTo(Number(e.target.value))} className={selectCls}>
              {all.map((h) => (
                <option key={h + 1} value={h + 1}>
                  {timeLabel((h + 1) * 60)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={fillRange}
              className="rounded-xl border border-brand-500 px-4 py-2 text-sm text-brand-700 hover:bg-brand-100"
            >
              انتخاب این بازه
            </button>
            <button
              type="button"
              onClick={() => setHours([])}
              className="rounded-xl border border-brand-200 px-4 py-2 text-sm hover:bg-brand-50"
            >
              پاک کردن همه
            </button>
          </div>
        </section>
      )}

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
        <h2 className="font-bold text-brand-700">ساعت‌های آزاد</h2>
        {canEdit && <p className="text-xs text-brand-600">روی هر ساعت بزنید تا روشن یا خاموش شود.</p>}
        <div className="grid grid-cols-2 gap-2">
          {all.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => toggle(h)}
              disabled={!canEdit}
              className={`rounded-xl px-2 py-2.5 text-sm ring-1 ${
                hours.includes(h)
                  ? 'bg-brand-700 text-white ring-brand-700'
                  : 'bg-white ring-brand-200 hover:bg-brand-50'
              } ${canEdit ? '' : 'opacity-70'}`}
            >
              {timeLabel(h * 60)} تا {timeLabel((h + 1) * 60)}
            </button>
          ))}
        </div>
        <p className="text-sm text-brand-600">
          {hours.length.toLocaleString('fa-IR')} ساعت انتخاب شده است.
        </p>
        {canEdit && (
          <button
            onClick={save}
            disabled={busy}
            className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            {busy ? 'لطفاً صبر کنید…' : 'ذخیره'}
          </button>
        )}
      </section>
    </div>
  )
}
