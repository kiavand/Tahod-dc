'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { addDays, groupByDay, tehranToday, timeRange } from '@/lib/time'
import { meetingError } from '@/lib/meeting-errors'

type Slot = { slot_start: string; slot_end: string }

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

export default function BookingForm({
  members,
  isManager,
}: {
  members: { id: string; name: string }[]
  isManager: boolean
}) {
  const router = useRouter()
  const [memberId, setMemberId] = useState(members[0]?.id ?? '')
  const [withoutIntro, setWithoutIntro] = useState(false)
  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [chosen, setChosen] = useState<Slot | null>(null)
  const [type, setType] = useState<'in_person' | 'online'>('in_person')
  const [place, setPlace] = useState('')
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!memberId) return
    let cancelled = false
    setSlots(null)
    setChosen(null)
    const from = tehranToday()
    createClient()
      .rpc('get_available_slots', {
        p_member: memberId,
        p_from: from,
        p_to: addDays(from, 28),
        p_without_introducer: withoutIntro,
      })
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setMsg({ ok: false, text: meetingError(error.message) })
          setSlots([])
          return
        }
        setSlots((data ?? []) as Slot[])
      })
    return () => {
      cancelled = true
    }
  }, [memberId, withoutIntro, reloadKey])

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!chosen) {
      setMsg({ ok: false, text: 'یک ساعت انتخاب کنید.' })
      return
    }
    if (!place.trim()) {
      setMsg({ ok: false, text: type === 'online' ? 'لینک جلسه را بنویسید.' : 'محل جلسه را بنویسید.' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('book_meeting', {
      p_member: memberId,
      p_start: chosen.slot_start,
      p_type: type,
      p_location: place.trim(),
      p_notes: notes.trim() || null,
      p_without_introducer: withoutIntro,
    })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: meetingError(error.message) })
      if (error.message.includes('slot_taken') || error.message.includes('slot_unavailable')) {
        setReloadKey((k) => k + 1)
      }
      return
    }
    router.push('/meetings')
    router.refresh()
  }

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

      {isManager && (
        <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
          <label className="block text-sm font-medium">عضو</label>
          <select
            value={memberId}
            onChange={(e) => {
              setMsg(null)
              setMemberId(e.target.value)
            }}
            className={inputCls}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={withoutIntro}
              onChange={(e) => {
                setMsg(null)
                setWithoutIntro(e.target.checked)
              }}
            />
            بدون معرف (فقط ساعت بالاسری مسئول لازم است؛ معرف زمان را می‌بیند)
          </label>
        </section>
      )}

      <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
        <h2 className="font-bold text-brand-700">انتخاب ساعت</h2>
        {slots === null && <p className="text-sm text-brand-600">در حال دریافت ساعت‌های آزاد…</p>}
        {slots !== null && slots.length === 0 && (
          <p className="text-sm text-brand-600">در ۴ هفته‌ی آینده ساعت آزادی پیدا نشد.</p>
        )}
        {slots !== null &&
          groupByDay(slots).map((g) => (
            <div key={g.key} className="rounded-xl bg-brand-50 p-3">
              <p className="mb-2 text-sm font-medium">{g.label}</p>
              <div className="flex flex-wrap gap-2">
                {g.items.map((s) => (
                  <button
                    key={s.slot_start}
                    type="button"
                    onClick={() => setChosen(s)}
                    className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${
                      chosen?.slot_start === s.slot_start
                        ? 'bg-brand-700 text-white ring-brand-700'
                        : 'bg-white ring-brand-200 hover:bg-brand-100'
                    }`}
                  >
                    {timeRange(s.slot_start, s.slot_end)}
                  </button>
                ))}
              </div>
            </div>
          ))}
      </section>

      {chosen && (
        <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
          <h2 className="font-bold text-brand-700">جزئیات جلسه</h2>
          <select value={type} onChange={(e) => setType(e.target.value as 'in_person' | 'online')} className={inputCls}>
            <option value="in_person">حضوری</option>
            <option value="online">آنلاین</option>
          </select>
          <input
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder={type === 'online' ? 'لینک جلسه' : 'محل جلسه'}
            className={inputCls}
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="توضیحات (اختیاری)"
            className={inputCls}
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
          >
            {busy ? 'لطفاً صبر کنید…' : 'ثبت جلسه'}
          </button>
        </form>
      )}
    </div>
  )
}
