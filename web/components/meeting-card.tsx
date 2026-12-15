'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { dayLabel, fa, timeRange } from '@/lib/time'
import { meetingError } from '@/lib/meeting-errors'
import { hoursOf, type MeetingRow } from '@/lib/meetings'

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

export default function MeetingCard({
  m,
  nowMs,
  showMember,
  canCancel,
  canDecide,
}: {
  m: MeetingRow
  nowMs: number
  showMember: boolean
  canCancel: boolean
  canDecide: boolean
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')

  const cancelled = m.status === 'cancelled'
  const finished = !cancelled && new Date(m.end_at).getTime() <= nowMs
  const future = new Date(m.start_at).getTime() > nowMs
  const hours = hoursOf(m)

  async function decide(approve: boolean) {
    if (!m.request_id) return
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('decide_request', {
      p_request: m.request_id,
      p_approve: approve,
    })
    setBusy(false)
    if (error) {
      setMsg(meetingError(error.message))
      return
    }
    router.refresh()
  }

  async function doCancel() {
    if (!reason.trim()) {
      setMsg('دلیل لغو را بنویسید.')
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('cancel_meeting', {
      p_meeting: m.id,
      p_reason: reason.trim(),
    })
    setBusy(false)
    if (error) {
      setMsg(meetingError(error.message))
      return
    }
    setCancelOpen(false)
    router.refresh()
  }

  const requestText =
    m.request_kind === 'two_hours'
      ? 'درخواست جلسه‌ی ۲ ساعته در انتظار تأیید بالاسری مسئول است (تا آن موقع ۱ ساعته می‌ماند).'
      : m.request_kind === 'no_introducer'
        ? 'درخواست «بدون معرف» در انتظار تأیید بالاسری مسئول است.'
        : null

  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-brand-200">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{dayLabel(m.start_at)}</p>
          <p className="text-sm">
            {timeRange(m.start_at, m.end_at)} ({fa(hours)} ساعته)
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${
            cancelled ? 'bg-red-50 text-red-700' : 'bg-brand-100 text-brand-900'
          }`}
        >
          {cancelled ? 'لغو شد' : finished ? 'برگزار شد' : 'برنامه‌ریزی‌شده'}
        </span>
      </div>

      <div className="mt-2 space-y-0.5 text-sm">
        {showMember && <p>عضو: {m.member_name}</p>}
        <p>بالاسری مسئول: {m.responsible_name ?? '—'}</p>
        {m.introducer_name && (
          <p>
            معرف: {m.introducer_name}
            {!m.introducer_attends && (
              <span className="text-brand-600"> (حضور ندارد؛ فقط از زمان مطلع است)</span>
            )}
          </p>
        )}
        <p>محل جلسه: {m.location_or_link ?? '—'}</p>
      </div>

      {cancelled && m.cancel_reason && (
        <p className="mt-2 text-sm text-red-700">دلیل لغو: {m.cancel_reason}</p>
      )}
      {requestText && !cancelled && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{requestText}</p>
      )}
      {msg && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {msg}
        </p>
      )}

      {!cancelled && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canDecide && m.request_id && (
            <>
              <button
                onClick={() => decide(true)}
                disabled={busy}
                className="rounded-xl bg-brand-700 px-4 py-1.5 text-sm text-white disabled:opacity-60"
              >
                تأیید
              </button>
              <button
                onClick={() => decide(false)}
                disabled={busy}
                className="rounded-xl border border-red-300 px-4 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                رد
              </button>
            </>
          )}
          {canCancel && future && (
            <button
              onClick={() => setCancelOpen(!cancelOpen)}
              disabled={busy}
              className="rounded-xl border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
            >
              لغو جلسه
            </button>
          )}
        </div>
      )}

      {cancelOpen && (
        <div className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="دلیل لغو (الزامی)"
            className={inputCls}
          />
          <div className="flex gap-2">
            <button
              onClick={doCancel}
              disabled={busy}
              className="rounded-xl bg-red-600 px-4 py-2 text-white disabled:opacity-60"
            >
              تأیید لغو
            </button>
            <button
              onClick={() => setCancelOpen(false)}
              className="rounded-xl border border-brand-200 px-4 py-2"
            >
              انصراف
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
