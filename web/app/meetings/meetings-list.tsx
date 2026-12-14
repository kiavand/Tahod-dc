'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { addDays, dayLabel, groupByDay, tehranToday, timeRange } from '@/lib/time'
import { meetingError } from '@/lib/meeting-errors'

type Participant = { id: string; name: string; kind: 'responsible' | 'introducer'; attends: boolean }
export type Meeting = {
  id: string
  start_at: string
  end_at: string
  meeting_type: 'in_person' | 'online'
  location_or_link: string | null
  notes: string | null
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show'
  cancel_reason: string | null
  member_id: string
  member_name: string
  participants: Participant[]
  without_introducer: boolean
  my_kind: string | null
}
type Slot = { slot_start: string; slot_end: string }

const statusLabels: Record<string, string> = {
  scheduled: 'برنامه‌ریزی‌شده',
  completed: 'برگزار شد',
  cancelled: 'لغو شد',
  no_show: 'غیبت',
}
const typeLabels: Record<string, string> = { in_person: 'حضوری', online: 'آنلاین' }

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

function Place({ value }: { value: string }) {
  if (/^https?:\/\//i.test(value)) {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        dir="ltr"
        className="break-all text-brand-700 underline"
      >
        {value}
      </a>
    )
  }
  return <span>{value}</span>
}

export default function MeetingsList({
  meetings,
  isAdmin,
  currentUserId,
  nowMs,
}: {
  meetings: Meeting[]
  isAdmin: boolean
  currentUserId: string
  nowMs: number
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<{ id: string; type: 'cancel' | 'reschedule' } | null>(null)
  const [reason, setReason] = useState('')
  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)

  const isUpcoming = (m: Meeting) => m.status === 'scheduled' && new Date(m.end_at).getTime() > nowMs
  const upcoming = meetings.filter(isUpcoming)
  const past = meetings.filter((m) => !isUpcoming(m)).reverse()

  const canManage = (m: Meeting) => isAdmin || m.member_id === currentUserId || m.my_kind === 'responsible'

  function openCancel(m: Meeting) {
    setMsg(null)
    setReason('')
    setOpen({ id: m.id, type: 'cancel' })
  }

  async function openReschedule(m: Meeting) {
    setMsg(null)
    setReason('')
    setSlots(null)
    setChosen(null)
    setOpen({ id: m.id, type: 'reschedule' })
    const from = tehranToday()
    const withoutIntro = m.without_introducer && (isAdmin || m.my_kind === 'responsible')
    const { data, error } = await createClient().rpc('get_available_slots', {
      p_member: m.member_id,
      p_from: from,
      p_to: addDays(from, 28),
      p_without_introducer: withoutIntro,
    })
    if (error) {
      setMsg({ ok: false, text: meetingError(error.message) })
      setSlots([])
      return
    }
    setSlots((data ?? []) as Slot[])
  }

  async function doCancel(m: Meeting) {
    if (!reason.trim()) {
      setMsg({ ok: false, text: 'دلیل لغو را بنویسید.' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('cancel_meeting', { p_meeting: m.id, p_reason: reason.trim() })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: meetingError(error.message) })
      return
    }
    setOpen(null)
    setMsg({ ok: true, text: 'جلسه لغو شد.' })
    router.refresh()
  }

  async function doReschedule(m: Meeting) {
    if (!chosen) {
      setMsg({ ok: false, text: 'ساعت جدید را انتخاب کنید.' })
      return
    }
    if (!reason.trim()) {
      setMsg({ ok: false, text: 'دلیل جابه‌جایی را بنویسید.' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('reschedule_meeting', {
      p_meeting: m.id,
      p_new_start: chosen,
      p_reason: reason.trim(),
    })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: meetingError(error.message) })
      return
    }
    setOpen(null)
    setMsg({ ok: true, text: 'جلسه جابه‌جا شد.' })
    router.refresh()
  }

  function renderCard(m: Meeting, upcomingFlag: boolean) {
    const manage = upcomingFlag && canManage(m)
    const isOpen = open?.id === m.id
    return (
      <div key={m.id} className="rounded-2xl bg-white p-4 ring-1 ring-brand-200">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-medium">{dayLabel(m.start_at)}</p>
            <p className="text-sm">{timeRange(m.start_at, m.end_at)}</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs ${
              m.status === 'cancelled' ? 'bg-red-50 text-red-700' : 'bg-brand-100 text-brand-900'
            }`}
          >
            {statusLabels[m.status] ?? m.status}
          </span>
        </div>

        <p className="mt-2 text-sm">عضو: {m.member_name}</p>
        <div className="mt-1 text-sm text-brand-600">
          {m.participants.map((p) => (
            <p key={p.id}>
              {p.kind === 'responsible' ? 'بالاسری مسئول' : 'معرف'}: {p.name}
              {!p.attends && ' (حضور ندارد؛ فقط از زمان مطلع است)'}
            </p>
          ))}
        </div>

        <p className="mt-2 text-sm">
          {typeLabels[m.meeting_type] ?? m.meeting_type}
          {m.location_or_link && (
            <>
              {' · '}
              <Place value={m.location_or_link} />
            </>
          )}
        </p>
        {m.notes && <p className="mt-1 text-sm text-brand-600">{m.notes}</p>}
        {m.status === 'cancelled' && m.cancel_reason && (
          <p className="mt-1 text-sm text-red-700">دلیل لغو: {m.cancel_reason}</p>
        )}

        {manage && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => openReschedule(m)}
              disabled={busy}
              className="rounded-xl border border-brand-500 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100 disabled:opacity-60"
            >
              جابه‌جایی
            </button>
            <button
              onClick={() => openCancel(m)}
              disabled={busy}
              className="rounded-xl border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              لغو جلسه
            </button>
          </div>
        )}

        {isOpen && open?.type === 'cancel' && (
          <div className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="دلیل لغو"
              className={inputCls}
            />
            <div className="flex gap-2">
              <button
                onClick={() => doCancel(m)}
                disabled={busy}
                className="rounded-xl bg-red-600 px-4 py-2 text-white disabled:opacity-60"
              >
                تأیید لغو
              </button>
              <button onClick={() => setOpen(null)} className="rounded-xl border border-brand-200 px-4 py-2">
                انصراف
              </button>
            </div>
          </div>
        )}

        {isOpen && open?.type === 'reschedule' && (
          <div className="mt-3 space-y-3 rounded-xl bg-brand-50 p-3">
            {slots === null && <p className="text-sm text-brand-600">در حال دریافت ساعت‌های آزاد…</p>}
            {slots !== null && slots.length === 0 && (
              <p className="text-sm text-brand-600">در ۴ هفته‌ی آینده ساعت آزادی پیدا نشد.</p>
            )}
            {slots !== null &&
              groupByDay(slots).map((g) => (
                <div key={g.key}>
                  <p className="mb-1 text-sm font-medium">{g.label}</p>
                  <div className="flex flex-wrap gap-2">
                    {g.items.map((s) => (
                      <button
                        key={s.slot_start}
                        type="button"
                        onClick={() => setChosen(s.slot_start)}
                        className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${
                          chosen === s.slot_start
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
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="دلیل جابه‌جایی"
              className={inputCls}
            />
            <div className="flex gap-2">
              <button
                onClick={() => doReschedule(m)}
                disabled={busy || !chosen}
                className="rounded-xl bg-brand-700 px-4 py-2 text-white disabled:opacity-60"
              >
                ثبت جابه‌جایی
              </button>
              <button onClick={() => setOpen(null)} className="rounded-xl border border-brand-200 px-4 py-2">
                انصراف
              </button>
            </div>
          </div>
        )}
      </div>
    )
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

      <section className="space-y-3">
        <h2 className="font-bold text-brand-700">جلسه‌های پیش‌رو ({upcoming.length})</h2>
        {upcoming.length === 0 && <p className="text-sm text-brand-600">جلسه‌ی پیش‌رویی ندارید.</p>}
        {upcoming.map((m) => renderCard(m, true))}
      </section>

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-bold text-brand-700">جلسه‌های گذشته و لغوشده</h2>
          {past.map((m) => renderCard(m, false))}
        </section>
      )}
    </div>
  )
}
