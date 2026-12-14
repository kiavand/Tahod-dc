'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { addDays, fa } from '@/lib/time'
import { dateLabel } from '@/lib/dates'
import { commitmentError } from '@/lib/commitment-errors'

type Status = 'not_done' | 'in_progress' | 'done' | 'cancelled'
type Priority = 'low' | 'normal' | 'high' | 'urgent'

export type Commitment = {
  id: string
  title: string
  description: string | null
  start_date: string
  due_date: string
  priority: Priority
  category: string | null
  expected_minutes: number | null
  status: Status
  status_updated_at: string
}
export type Report = {
  id: string
  commitment_id: string
  kind: 'member_report' | 'supervisor_correction'
  status_after: Status
  note: string | null
  created_at: string
}

const statusLabels: Record<Status, string> = {
  not_done: 'انجام نشده',
  in_progress: 'در حال انجام',
  done: 'انجام شد',
  cancelled: 'لغو شد',
}
const statusCls: Record<Status, string> = {
  not_done: 'bg-brand-100 text-brand-900',
  in_progress: 'bg-amber-50 text-amber-800',
  done: 'bg-brand-700 text-white',
  cancelled: 'bg-red-50 text-red-700',
}
const priorityLabels: Record<Priority, string> = {
  low: 'اولویت پایین',
  normal: 'اولویت معمولی',
  high: 'اولویت بالا',
  urgent: 'فوری',
}
const REPORT_STATUSES: Status[] = ['not_done', 'in_progress', 'done']

const timeFmt = new Intl.DateTimeFormat('fa-IR', {
  timeZone: 'Asia/Tehran',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'
const smallBtn =
  'rounded-xl border border-brand-500 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100 disabled:opacity-60'

type Panel = { id: string; type: 'edit' | 'correct' | 'cancel' | 'history' } | null

export default function Board({
  memberId,
  weekStart,
  planId,
  commitments,
  reports,
  canManage,
  canCancel,
  isOwn,
  today,
}: {
  memberId: string
  weekStart: string
  planId: string | null
  commitments: Commitment[]
  reports: Report[]
  canManage: boolean
  canCancel: boolean
  isOwn: boolean
  today: string
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [text, setText] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [showNew, setShowNew] = useState(false)

  const active = commitments.filter((c) => c.status !== 'cancelled')
  const doneCount = active.filter((c) => c.status === 'done').length
  const isOverdue = (c: Commitment) =>
    (c.status === 'not_done' || c.status === 'in_progress') && c.due_date < today
  const overdueCount = active.filter(isOverdue).length
  const percent = active.length ? Math.round((doneCount / active.length) * 100) : 0

  async function run(
    fn: () => PromiseLike<{ error: { message: string } | null }>,
    okText: string,
    after?: () => void
  ) {
    setBusy(true)
    setMsg(null)
    const { error } = await fn()
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: commitmentError(error.message) })
      return false
    }
    setMsg({ ok: true, text: okText })
    after?.()
    router.refresh()
    return true
  }

  function openPanel(id: string, type: 'edit' | 'correct' | 'cancel' | 'history') {
    setText('')
    setMsg(null)
    setPanel(panel && panel.id === id && panel.type === type ? null : { id, type })
  }

  function report(c: Commitment, status: Status) {
    const note = (notes[c.id] ?? '').trim()
    return run(
      () =>
        createClient().rpc('report_commitment', {
          p_id: c.id,
          p_status: status,
          p_note: note || null,
        }),
      'وضعیت ثبت شد.',
      () => setNotes((prev) => ({ ...prev, [c.id]: '' }))
    )
  }

  function correct(c: Commitment, status: Status) {
    if (!text.trim()) {
      setMsg({ ok: false, text: 'دلیل اصلاح را بنویسید.' })
      return
    }
    return run(
      () =>
        createClient().rpc('set_commitment_status', {
          p_id: c.id,
          p_status: status,
          p_reason: text.trim(),
        }),
      'وضعیت اصلاح شد.',
      () => setPanel(null)
    )
  }

  function cancel(c: Commitment) {
    if (!text.trim()) {
      setMsg({ ok: false, text: 'دلیل لغو را بنویسید.' })
      return
    }
    return run(
      () =>
        createClient().rpc('set_commitment_status', {
          p_id: c.id,
          p_status: 'cancelled',
          p_reason: text.trim(),
        }),
      'تعهد لغو شد.',
      () => setPanel(null)
    )
  }

  async function submitEdit(e: React.FormEvent<HTMLFormElement>, c: Commitment) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const reason = String(d.get('reason') ?? '').trim()
    if (!reason) {
      setMsg({ ok: false, text: 'دلیل ویرایش را بنویسید.' })
      return
    }
    const minutes = String(d.get('minutes') ?? '').trim()
    await run(
      () =>
        createClient().rpc('update_commitment', {
          p_id: c.id,
          p_reason: reason,
          p_title: String(d.get('title') ?? ''),
          p_description: String(d.get('description') ?? ''),
          p_start: String(d.get('start') ?? ''),
          p_due: String(d.get('due') ?? ''),
          p_priority: String(d.get('priority') ?? 'normal'),
          p_category: String(d.get('category') ?? '').trim() || null,
          p_expected_minutes: minutes ? Number(minutes) : null,
        }),
      'تعهد ویرایش شد.',
      () => setPanel(null)
    )
  }

  async function submitNew(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const d = new FormData(form)
    const title = String(d.get('title') ?? '').trim()
    if (!title) {
      setMsg({ ok: false, text: 'عنوان تعهد را بنویسید.' })
      return
    }
    setBusy(true)
    setMsg(null)
    const sb = createClient()
    let plan = planId
    if (!plan) {
      const { data, error } = await sb.rpc('get_or_create_weekly_plan', {
        p_member: memberId,
        p_week_start: weekStart,
      })
      if (error || !data) {
        setBusy(false)
        setMsg({ ok: false, text: commitmentError(error?.message ?? 'plan_not_found') })
        return
      }
      plan = data as string
    }
    const minutes = String(d.get('minutes') ?? '').trim()
    const { error } = await sb.rpc('create_commitment', {
      p_plan: plan,
      p_title: title,
      p_start: String(d.get('start') ?? ''),
      p_due: String(d.get('due') ?? ''),
      p_description: String(d.get('description') ?? '').trim() || null,
      p_priority: String(d.get('priority') ?? 'normal'),
      p_category: String(d.get('category') ?? '').trim() || null,
      p_expected_minutes: minutes ? Number(minutes) : null,
    })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: commitmentError(error.message) })
      return
    }
    setMsg({ ok: true, text: 'تعهد ثبت شد.' })
    form.reset()
    setShowNew(false)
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

      <div className="rounded-2xl bg-white p-4 text-sm ring-1 ring-brand-200">
        <p>
          انجام‌شده: {fa(doneCount)} از {fa(active.length)} ({fa(percent)}٪)
          {overdueCount > 0 && <span className="text-red-700"> · عقب‌افتاده: {fa(overdueCount)}</span>}
        </p>
      </div>

      {canManage && (
        <div className="space-y-3">
          <button
            onClick={() => setShowNew(!showNew)}
            className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600"
          >
            {showNew ? 'بستن فرم' : 'تعهد جدید'}
          </button>
          {showNew && (
            <form
              onSubmit={submitNew}
              className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200"
            >
              <input name="title" placeholder="عنوان" required className={inputCls} />
              <input name="description" placeholder="توضیحات (اختیاری)" className={inputCls} />
              <label className="block text-xs text-brand-600">تاریخ شروع</label>
              <input type="date" name="start" defaultValue={weekStart} required dir="ltr" className={inputCls} />
              <label className="block text-xs text-brand-600">مهلت انجام</label>
              <input
                type="date"
                name="due"
                defaultValue={addDays(weekStart, 6)}
                required
                dir="ltr"
                className={inputCls}
              />
              <select name="priority" defaultValue="normal" className={inputCls}>
                <option value="low">اولویت پایین</option>
                <option value="normal">اولویت معمولی</option>
                <option value="high">اولویت بالا</option>
                <option value="urgent">فوری</option>
              </select>
              <input name="category" placeholder="دسته‌بندی (اختیاری)" className={inputCls} />
              <input
                name="minutes"
                type="number"
                min="1"
                placeholder="زمان مورد انتظار به دقیقه (اختیاری)"
                dir="ltr"
                className={`${inputCls} text-left`}
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
              >
                {busy ? 'لطفاً صبر کنید…' : 'ثبت تعهد'}
              </button>
            </form>
          )}
        </div>
      )}

      {commitments.length === 0 && (
        <p className="rounded-2xl bg-white p-5 text-sm text-brand-600 ring-1 ring-brand-200">
          برای این هفته تعهدی ثبت نشده است.
        </p>
      )}

      {commitments.map((c) => {
        const cReports = reports.filter((r) => r.commitment_id === c.id)
        const overdue = isOverdue(c)
        return (
          <div key={c.id} className="rounded-2xl bg-white p-4 ring-1 ring-brand-200">
            <div className="flex items-start justify-between gap-2">
              <p className={`font-medium ${c.status === 'cancelled' ? 'line-through' : ''}`}>{c.title}</p>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${statusCls[c.status]}`}>
                {statusLabels[c.status]}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-brand-600">
              <span>{priorityLabels[c.priority]}</span>
              {c.category && <span>{c.category}</span>}
              {c.expected_minutes && <span>{fa(c.expected_minutes)} دقیقه</span>}
            </div>
            <p className="mt-1 text-sm">
              از {dateLabel(c.start_date)} تا {dateLabel(c.due_date)}
              {overdue && <span className="text-red-700"> · عقب‌افتاده</span>}
            </p>
            {c.description && <p className="mt-1 text-sm text-brand-600">{c.description}</p>}

            {isOwn && c.status !== 'cancelled' && (
              <div className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3">
                <input
                  value={notes[c.id] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  placeholder="توضیح کوتاه درباره‌ی پیشرفت (اختیاری)"
                  maxLength={1000}
                  className={inputCls}
                />
                <div className="flex flex-wrap gap-2">
                  {REPORT_STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => report(c, s)}
                      disabled={busy || c.status === s}
                      className={`rounded-xl px-3 py-1.5 text-sm ring-1 disabled:opacity-60 ${
                        c.status === s
                          ? 'bg-brand-700 text-white ring-brand-700'
                          : 'bg-white ring-brand-200 hover:bg-brand-100'
                      }`}
                    >
                      {statusLabels[s]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {canManage && (
                <button onClick={() => openPanel(c.id, 'edit')} disabled={busy} className={smallBtn}>
                  ویرایش
                </button>
              )}
              {canManage && (
                <button onClick={() => openPanel(c.id, 'correct')} disabled={busy} className={smallBtn}>
                  اصلاح وضعیت
                </button>
              )}
              {canCancel && c.status !== 'cancelled' && (
                <button
                  onClick={() => openPanel(c.id, 'cancel')}
                  disabled={busy}
                  className="rounded-xl border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  لغو تعهد
                </button>
              )}
              <button
                onClick={() => openPanel(c.id, 'history')}
                className="rounded-xl border border-brand-200 px-3 py-1.5 text-sm hover:bg-brand-50"
              >
                سوابق ({fa(cReports.length)})
              </button>
            </div>

            {panel?.id === c.id && panel.type === 'edit' && (
              <form
                onSubmit={(e) => submitEdit(e, c)}
                className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3"
              >
                <input name="title" defaultValue={c.title} required className={inputCls} />
                <input name="description" defaultValue={c.description ?? ''} placeholder="توضیحات" className={inputCls} />
                <input type="date" name="start" defaultValue={c.start_date} required dir="ltr" className={inputCls} />
                <input type="date" name="due" defaultValue={c.due_date} required dir="ltr" className={inputCls} />
                <select name="priority" defaultValue={c.priority} className={inputCls}>
                  <option value="low">اولویت پایین</option>
                  <option value="normal">اولویت معمولی</option>
                  <option value="high">اولویت بالا</option>
                  <option value="urgent">فوری</option>
                </select>
                <input name="category" defaultValue={c.category ?? ''} placeholder="دسته‌بندی" className={inputCls} />
                <input
                  name="minutes"
                  type="number"
                  min="1"
                  defaultValue={c.expected_minutes ?? ''}
                  placeholder="زمان مورد انتظار (دقیقه)"
                  dir="ltr"
                  className={`${inputCls} text-left`}
                />
                <input name="reason" placeholder="دلیل ویرایش (الزامی)" className={inputCls} />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-brand-700 px-4 py-2 text-white disabled:opacity-60"
                  >
                    ذخیره
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanel(null)}
                    className="rounded-xl border border-brand-200 px-4 py-2"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            )}

            {panel?.id === c.id && panel.type === 'correct' && (
              <div className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="دلیل اصلاح (الزامی)"
                  className={inputCls}
                />
                <div className="flex flex-wrap gap-2">
                  {REPORT_STATUSES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => correct(c, s)}
                      disabled={busy || c.status === s}
                      className="rounded-xl bg-white px-3 py-1.5 text-sm ring-1 ring-brand-200 hover:bg-brand-100 disabled:opacity-60"
                    >
                      {statusLabels[s]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {panel?.id === c.id && panel.type === 'cancel' && (
              <div className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="دلیل لغو (الزامی)"
                  className={inputCls}
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => cancel(c)}
                    disabled={busy}
                    className="rounded-xl bg-red-600 px-4 py-2 text-white disabled:opacity-60"
                  >
                    تأیید لغو
                  </button>
                  <button onClick={() => setPanel(null)} className="rounded-xl border border-brand-200 px-4 py-2">
                    انصراف
                  </button>
                </div>
              </div>
            )}

            {panel?.id === c.id && panel.type === 'history' && (
              <div className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3 text-sm">
                {cReports.length === 0 && <p className="text-brand-600">هنوز گزارشی ثبت نشده است.</p>}
                {cReports.map((r) => (
                  <div key={r.id} className="rounded-lg bg-white p-2 ring-1 ring-brand-200">
                    <p className="text-xs text-brand-600">
                      {r.kind === 'member_report' ? 'گزارش عضو' : 'اصلاح بالاسری'} · {timeFmt.format(new Date(r.created_at))}
                    </p>
                    <p>
                      وضعیت: {statusLabels[r.status_after]}
                      {r.note && <> · {r.note}</>}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
