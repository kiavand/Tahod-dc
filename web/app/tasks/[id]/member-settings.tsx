'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { btn } from '@/lib/ui'

type Candidate = { id: string; full_name: string }
type Level = 'member' | 'introducer' | 'supervisor'

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

export default function MemberSettings({
  member,
  introducerId,
  candidates,
  isAdmin,
  hasIntroducer,
}: {
  member: {
    id: string
    full_name: string
    phone: string | null
    is_active: boolean
    level: Level
    without_introducer: boolean
  }
  introducerId: string
  candidates: Candidate[]
  isAdmin: boolean
  hasIntroducer: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [pass, setPass] = useState('')

  async function patch(body: unknown, okText: string) {
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch(`/api/team/members/${member.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || 'خطایی رخ داد.' })
        return false
      }
      setMsg({ ok: true, text: okText })
      router.refresh()
      return true
    } catch {
      setMsg({ ok: false, text: 'اتصال برقرار نشد.' })
      return false
    } finally {
      setBusy(false)
    }
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const body: Record<string, unknown> = {
      full_name: d.get('full_name'),
      phone: d.get('phone'),
      level: d.get('level'),
    }
    if (!isAdmin && d.get('introducer_id') !== null) body.introducer_id = d.get('introducer_id')
    await patch(body, 'اطلاعات ذخیره شد.')
  }

  async function toggleWithout(checked: boolean) {
    await patch(
      { without_introducer: checked },
      checked
        ? 'از این به بعد جلسه‌ی این عضو بدون حضور معرف برگزار می‌شود.'
        : 'معرف دوباره در جلسه‌های این عضو حضور دارد.'
    )
  }

  async function toggleActive() {
    const t = member.is_active ? `حساب «${member.full_name}» غیرفعال شود؟` : `حساب «${member.full_name}» فعال شود؟`
    if (!window.confirm(t)) return
    await patch({ is_active: !member.is_active }, member.is_active ? 'حساب غیرفعال شد.' : 'حساب فعال شد.')
  }

  async function savePass() {
    const ok = await patch({ password: pass }, 'رمز جدید ثبت شد.')
    if (ok) setPass('')
  }

  return (
    <section className="mb-6 space-y-3">
      {hasIntroducer && (
        <label className="flex items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-brand-200">
          <input
            type="checkbox"
            checked={member.without_introducer}
            disabled={busy}
            onChange={(e) => toggleWithout(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span className="text-sm">
            <b>جلسه بدون معرف برگزار می‌شود</b>
            <br />
            تا وقتی تیک خورده است، معرف در جلسه‌ی این عضو حضور ندارد و فقط زمان جلسه را می‌بیند.
          </span>
        </label>
      )}

      <button onClick={() => setOpen(!open)} className={btn}>
        {open ? 'بستن ویرایش' : 'سطح و ویرایش اطلاعات'}
      </button>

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

      {open && (
        <div className="space-y-4 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
          <form onSubmit={save} className="space-y-2">
            <input name="full_name" defaultValue={member.full_name} required className={inputCls} />
            <input
              name="phone"
              defaultValue={member.phone ?? ''}
              placeholder="تلفن"
              dir="ltr"
              className={`${inputCls} text-left`}
            />

            <label className="block text-xs text-brand-600">سطح</label>
            <select name="level" defaultValue={member.level} className={inputCls}>
              <option value="member">عضو</option>
              <option value="introducer">معرف (می‌تواند معرف عضوها باشد)</option>
              <option value="supervisor">بالاسری (با همه‌ی اجازه‌ها)</option>
            </select>
            <p className="text-xs text-brand-600">
              ارتقا همان نام‌کاربری و پنل را بالاتر می‌برد: عضو، معرف، بالاسری. بالاسری عضو می‌سازد و جلسه و تعهد
              را مدیریت می‌کند.
            </p>

            {!isAdmin && (
              <>
                <label className="block text-xs text-brand-600">معرف</label>
                <select name="introducer_id" defaultValue={introducerId} className={inputCls}>
                  <option value="self">خودم</option>
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name}
                    </option>
                  ))}
                </select>
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-brand-700 px-5 py-2 text-white disabled:opacity-60"
            >
              ذخیره
            </button>
          </form>

          <div className="flex gap-2">
            <input
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="رمز جدید"
              dir="ltr"
              className={`${inputCls} text-left`}
            />
            <button
              onClick={savePass}
              disabled={busy || pass.length < 8}
              className="shrink-0 rounded-xl border border-brand-500 px-4 text-brand-700 disabled:opacity-60"
            >
              ثبت رمز
            </button>
          </div>

          <button
            onClick={toggleActive}
            disabled={busy}
            className="rounded-xl border border-red-300 px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
          >
            {member.is_active ? 'غیرفعال‌سازی حساب' : 'فعال‌سازی حساب'}
          </button>
        </div>
      )}
    </section>
  )
}
