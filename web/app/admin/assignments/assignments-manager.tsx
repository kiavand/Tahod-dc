'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Person = { id: string; full_name: string; username: string; role: string }
type Assignment = {
  id: string
  member_id: string
  supervisor_id: string
  is_primary: boolean
  is_introducer: boolean
  can_view_member: boolean
  can_view_plans: boolean
  can_manage_commitments: boolean
  can_cancel_commitments: boolean
  can_view_reports: boolean
  can_manage_meetings: boolean
  can_view_history: boolean
}

const PERM_LABELS: [keyof Assignment, string][] = [
  ['can_view_member', 'مشاهده اطلاعات عضو'],
  ['can_view_plans', 'مشاهده برنامه و وظایف'],
  ['can_manage_commitments', 'ثبت و ویرایش تعهدات'],
  ['can_cancel_commitments', 'لغو تعهدات'],
  ['can_view_reports', 'مشاهده گزارش عملکرد'],
  ['can_manage_meetings', 'مدیریت رزرو جلسات'],
  ['can_view_history', 'مشاهده سوابق'],
]

const selectCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

function SlotPicker({
  label,
  currentId,
  options,
  busy,
  onSave,
}: {
  label: string
  currentId: string | null
  options: Person[]
  busy: boolean
  onSave: (id: string) => void
}) {
  const [sel, setSel] = useState(currentId ?? '')
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex gap-2">
        <select value={sel} onChange={(e) => setSel(e.target.value)} className={selectCls}>
          <option value="" disabled>
            انتخاب
          </option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.full_name}
            </option>
          ))}
        </select>
        <button
          onClick={() => onSave(sel)}
          disabled={busy || !sel || sel === currentId}
          className="shrink-0 rounded-xl bg-brand-700 px-4 text-white disabled:opacity-50"
        >
          ثبت
        </button>
      </div>
    </div>
  )
}

export default function AssignmentsManager({
  people,
  assignments,
}: {
  people: Person[]
  assignments: Assignment[]
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const members = people.filter((p) => p.role === 'member')
  const supervisors = people.filter((p) => p.role === 'supervisor')
  const nameOf = (id: string) => people.find((p) => p.id === id)?.full_name ?? 'نامشخص'

  async function call(url: string, method: string, body: unknown, okText: string) {
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || 'خطایی رخ داد.' })
        return
      }
      setMsg({ ok: true, text: okText })
      router.refresh()
    } catch {
      setMsg({ ok: false, text: 'اتصال برقرار نشد.' })
    } finally {
      setBusy(false)
    }
  }

  const setSlot = (memberId: string, personId: string, kind: 'responsible' | 'introducer') =>
    call(
      '/api/admin/assignments',
      'POST',
      { member_id: memberId, person_id: personId, kind },
      kind === 'responsible' ? 'بالاسری مسئول ثبت شد.' : 'معرف ثبت شد.'
    )

  const togglePerm = (a: Assignment, key: keyof Assignment) =>
    call(`/api/admin/assignments/${a.id}`, 'PATCH', { permissions: { [key]: !a[key] } }, 'مجوز تغییر کرد.')

  async function endAssignment(a: Assignment) {
    if (!window.confirm(`ارتباط با «${nameOf(a.supervisor_id)}» پایان یابد؟ سوابق حفظ می‌شود.`)) return
    await call(`/api/admin/assignments/${a.id}`, 'PATCH', { end: true }, 'ارتباط پایان یافت.')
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

      {members.length === 0 && <p className="text-sm text-brand-600">هنوز عضوی ساخته نشده است.</p>}

      {members.map((m) => {
        const resp = assignments.find((a) => a.member_id === m.id && a.is_primary) ?? null
        const intro = assignments.find((a) => a.member_id === m.id && a.is_introducer) ?? null
        const legacy = assignments.filter((a) => a.member_id === m.id && !a.is_primary && !a.is_introducer)

        return (
          <div key={m.id} className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-brand-200">
            <p className="font-bold text-brand-700">{m.full_name}</p>

            <SlotPicker
              key={`${m.id}-resp-${resp?.supervisor_id ?? 'none'}`}
              label="بالاسری مسئول"
              currentId={resp?.supervisor_id ?? null}
              options={supervisors}
              busy={busy}
              onSave={(id) => setSlot(m.id, id, 'responsible')}
            />

            {resp && (
              <div className="rounded-xl bg-brand-50 p-3">
                <p className="mb-2 text-xs text-brand-600">مجوزهای بالاسری مسئول</p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {PERM_LABELS.map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={Boolean(resp[key])}
                        disabled={busy}
                        onChange={() => togglePerm(resp, key)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <button
                  onClick={() => endAssignment(resp)}
                  disabled={busy}
                  className="mt-3 rounded-xl border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
                >
                  پایان ارتباط
                </button>
              </div>
            )}

            <SlotPicker
              key={`${m.id}-intro-${intro?.supervisor_id ?? 'none'}`}
              label="معرف (فقط زمان جلسه را می‌بیند و در جلسه حضور دارد)"
              currentId={intro?.supervisor_id ?? null}
              options={people.filter((p) => p.id !== m.id)}
              busy={busy}
              onSave={(id) => setSlot(m.id, id, 'introducer')}
            />
            {intro && (
              <button
                onClick={() => endAssignment(intro)}
                disabled={busy}
                className="rounded-xl border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                پایان ارتباط معرف
              </button>
            )}

            {legacy.length > 0 && (
              <div className="rounded-xl bg-brand-50 p-3">
                <p className="mb-2 text-xs text-brand-600">ارتباط‌های قدیمی (دیگر در جلسه‌ها استفاده نمی‌شوند)</p>
                {legacy.map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-sm">
                    <span>{nameOf(a.supervisor_id)}</span>
                    <button
                      onClick={() => endAssignment(a)}
                      disabled={busy}
                      className="rounded-xl border border-red-300 px-3 py-1 text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      پایان ارتباط
                    </button>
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
