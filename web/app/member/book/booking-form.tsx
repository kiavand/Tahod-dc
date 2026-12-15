'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { minutesOf, timeLabel, timeRange } from '@/lib/time'
import { meetingError } from '@/lib/meeting-errors'
import type { BookingOption } from '@/lib/meetings'

type Slot = BookingOption & { slot_start: string; slot_end: string; slot_hour: number }

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

export default function BookingForm({
  memberId,
  options,
  closesAt,
  isAdmin,
}: {
  memberId: string
  options: BookingOption[]
  closesAt: string
  isAdmin: boolean
}) {
  const router = useRouter()
  const slots = options.filter(
    (o): o is Slot => o.slot_start !== null && o.slot_end !== null && o.slot_hour !== null
  )
  const normal = slots.filter((s) => s.mode !== 'request')
  const request = slots.filter((s) => s.mode === 'request')

  const [chosen, setChosen] = useState<Slot | null>(null)
  const [place, setPlace] = useState('')
  const [two, setTwo] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const closeLabel = `ساعت ${timeLabel(minutesOf(closesAt))}`

  function pick(s: Slot) {
    setChosen(s)
    setTwo(false)
    setMsg(null)
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!chosen) return
    if (place.trim().length < 2) {
      setMsg('محل جلسه را بنویسید.')
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('book_slot', {
      p_member: memberId,
      p_hour: chosen.slot_hour,
      p_location: place.trim(),
      p_two_hours: two,
    })
    setBusy(false)
    if (error) {
      setMsg(meetingError(error.message))
      if (error.message.includes('slot_taken') || error.message.includes('slot_unavailable')) {
        router.refresh()
        setChosen(null)
      }
      return
    }
    router.push(isAdmin ? '/admin/meetings' : '/member')
    router.refresh()
  }

  const btn = (s: Slot) => (
    <button
      key={s.slot_start}
      type="button"
      onClick={() => pick(s)}
      className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${
        chosen?.slot_start === s.slot_start
          ? 'bg-brand-700 text-white ring-brand-700'
          : 'bg-white ring-brand-200 hover:bg-brand-100'
      }`}
    >
      {timeRange(s.slot_start, s.slot_end)}
    </button>
  )

  return (
    <div className="space-y-5">
      {msg && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {msg}
        </p>
      )}

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
        <h2 className="font-bold text-brand-700">ساعت‌های آزاد</h2>
        {slots.length === 0 && (
          <p className="text-sm text-brand-600">
            ساعت آزادی پیدا نشد. ممکن است بالاسری مسئول هنوز ساعت‌هایش را ثبت نکرده باشد.
          </p>
        )}
        {normal.length > 0 && <div className="flex flex-wrap gap-2">{normal.map(btn)}</div>}
      </section>

      {request.length > 0 && (
        <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
          <h2 className="font-bold text-brand-700">نیازمند تأیید بالاسری مسئول</h2>
          <p className="text-xs text-brand-600">
            در این ساعت‌ها معرف شما آزاد نیست. اگر انتخاب کنید، درخواست «جلسه بدون معرف» برای بالاسری مسئول
            فرستاده می‌شود. اگر تا شنبه {closeLabel} تأیید نشود، رزرو لغو می‌شود.
          </p>
          <div className="flex flex-wrap gap-2">{request.map(btn)}</div>
        </section>
      )}

      {chosen && (
        <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
          <h2 className="font-bold text-brand-700">جزئیات جلسه</h2>
          <p className="text-sm">ساعت انتخابی: {timeRange(chosen.slot_start, chosen.slot_end)} (جلسه‌ی حضوری)</p>
          <input
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="محل جلسه (الزامی)"
            maxLength={200}
            className={inputCls}
          />
          {chosen.can_two && (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={two}
                onChange={(e) => setTwo(e.target.checked)}
                className="mt-1 h-4 w-4"
              />
              <span>
                درخواست جلسه‌ی ۲ ساعته
                {!isAdmin &&
                  ` (نیاز به تأیید بالاسری مسئول دارد؛ بدون تأیید تا شنبه ${closeLabel}، جلسه ۱ ساعته می‌ماند)`}
              </span>
            </label>
          )}
          {chosen.mode === 'request' && !isAdmin && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              این ساعت تا تأیید بالاسری مسئول برای شما نگه داشته می‌شود.
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            {busy ? 'لطفاً صبر کنید…' : chosen.mode === 'request' && !isAdmin ? 'ارسال درخواست' : 'ثبت جلسه'}
          </button>
        </form>
      )}
    </div>
  )
}
