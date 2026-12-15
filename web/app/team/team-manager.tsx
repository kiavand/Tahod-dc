'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export type TeamMember = {
  id: string
  full_name: string
  username: string
  phone: string | null
  is_active: boolean
  also_supervisor: boolean
  introducer_id: string | null
  introducer_name: string | null
}
export type Candidate = { id: string; full_name: string }

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

export default function TeamManager({
  members,
  candidates,
  currentId,
}: {
  members: TeamMember[]
  candidates: Candidate[]
  currentId: string
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [editFor, setEditFor] = useState<string | null>(null)
  const [resetFor, setResetFor] = useState<string | null>(null)
  const [newPass, setNewPass] = useState('')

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

  function IntroSelect({ defaultValue }: { defaultValue: string }) {
    return (
      <select name="introducer_id" defaultValue={defaultValue} className={inputCls}>
        <option value="self">خودم (بالاسری مسئول، معرف هم هستم)</option>
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {c.full_name}
          </option>
        ))}
      </select>
    )
  }

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const d = new FormData(form)
    const ok = await call(
      '/api/team/members',
      'POST',
      {
        full_name: d.get('full_name'),
        username: d.get('username'),
        password: d.get('password'),
        phone: d.get('phone'),
        introducer_id: d.get('introducer_id'),
        also_supervisor: d.get('also_supervisor') === 'on',
      },
      'عضو ساخته شد. نام‌کاربری و رمز را به خودش بدهید.'
    )
    if (ok) form.reset()
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>, m: TeamMember) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const ok = await call(
      `/api/team/members/${m.id}`,
      'PATCH',
      {
        full_name: d.get('full_name'),
        phone: d.get('phone'),
        introducer_id: d.get('introducer_id'),
        also_supervisor: d.get('also_supervisor') === 'on',
      },
      'اطلاعات ذخیره شد.'
    )
    if (ok) setEditFor(null)
  }

  async function toggleActive(m: TeamMember) {
    const text = m.is_active ? `حساب «${m.full_name}» غیرفعال شود؟` : `حساب «${m.full_name}» فعال شود؟`
    if (!window.confirm(text)) return
    await call(
      `/api/team/members/${m.id}`,
      'PATCH',
      { is_active: !m.is_active },
      m.is_active ? 'حساب غیرفعال شد.' : 'حساب فعال شد.'
    )
  }

  async function savePassword(id: string) {
    const ok = await call(`/api/team/members/${id}`, 'PATCH', { password: newPass }, 'رمز جدید ثبت شد.')
    if (ok) {
      setResetFor(null)
      setNewPass('')
    }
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

      <form onSubmit={onCreate} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
        <h2 className="font-bold text-brand-700">افزودن عضو</h2>
        <input name="full_name" placeholder="نام و نام خانوادگی" required className={inputCls} />
        <input
          name="username"
          placeholder="نام‌کاربری (انگلیسی)"
          dir="ltr"
          autoCapitalize="none"
          required
          className={`${inputCls} text-left`}
        />
        <input
          name="password"
          placeholder="رمز اولیه (حداقل ۸ کاراکتر)"
          dir="ltr"
          required
          className={`${inputCls} text-left`}
        />
        <input name="phone" placeholder="تلفن (اختیاری)" dir="ltr" className={`${inputCls} text-left`} />
        <label className="block text-xs text-brand-600">معرف</label>
        <IntroSelect defaultValue="self" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="also_supervisor" className="h-4 w-4" />
          عضو است و بالاسری هم هست (می‌تواند معرف باشد)
        </label>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {busy ? 'لطفاً صبر کنید…' : 'ساخت عضو'}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="font-bold text-brand-700">اعضای تیم ({members.length})</h2>
        {members.length === 0 && <p className="text-sm text-brand-600">هنوز عضوی ندارید.</p>}
        {members.map((m) => {
          const introLabel =
            m.introducer_id === currentId ? 'خودم' : (m.introducer_name ?? 'تعیین نشده')
          return (
            <div key={m.id} className="rounded-2xl bg-white p-4 ring-1 ring-brand-200">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{m.full_name}</p>
                  <p dir="ltr" className="text-right text-sm text-brand-600">
                    {m.username}
                  </p>
                  {m.phone && (
                    <p dir="ltr" className="text-right text-sm text-brand-600">
                      {m.phone}
                    </p>
                  )}
                </div>
                <div className="text-left text-sm">
                  <p className={m.is_active ? 'text-brand-600' : 'text-red-600'}>
                    {m.is_active ? 'فعال' : 'غیرفعال'}
                  </p>
                  {m.also_supervisor && <p className="text-brand-600">عضو و بالاسری</p>}
                </div>
              </div>
              <p className="mt-2 text-sm">معرف: {introLabel}</p>

              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/tasks/${m.id}`}
                  className="rounded-xl bg-brand-700 px-3 py-1.5 text-sm text-white hover:bg-brand-600"
                >
                  تعهدها
                </Link>
                <button
                  onClick={() => setEditFor(editFor === m.id ? null : m.id)}
                  className="rounded-xl border border-brand-500 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
                >
                  ویرایش
                </button>
                <button
                  onClick={() => {
                    setResetFor(resetFor === m.id ? null : m.id)
                    setNewPass('')
                  }}
                  className="rounded-xl border border-brand-200 px-3 py-1.5 text-sm hover:bg-brand-50"
                >
                  رمز جدید
                </button>
                <button
                  onClick={() => toggleActive(m)}
                  disabled={busy}
                  className="rounded-xl border border-brand-200 px-3 py-1.5 text-sm hover:bg-brand-50 disabled:opacity-60"
                >
                  {m.is_active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                </button>
              </div>

              {editFor === m.id && (
                <form onSubmit={(e) => saveEdit(e, m)} className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3">
                  <input name="full_name" defaultValue={m.full_name} required className={inputCls} />
                  <input
                    name="phone"
                    defaultValue={m.phone ?? ''}
                    placeholder="تلفن"
                    dir="ltr"
                    className={`${inputCls} text-left`}
                  />
                  <label className="block text-xs text-brand-600">معرف</label>
                  <IntroSelect
                    defaultValue={m.introducer_id && m.introducer_id !== currentId ? m.introducer_id : 'self'}
                  />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="also_supervisor"
                      defaultChecked={m.also_supervisor}
                      className="h-4 w-4"
                    />
                    عضو است و بالاسری هم هست
                  </label>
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
                      onClick={() => setEditFor(null)}
                      className="rounded-xl border border-brand-200 px-4 py-2"
                    >
                      انصراف
                    </button>
                  </div>
                </form>
              )}

              {resetFor === m.id && (
                <div className="mt-3 flex gap-2">
                  <input
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    placeholder="رمز جدید"
                    dir="ltr"
                    className={`${inputCls} text-left`}
                  />
                  <button
                    onClick={() => savePassword(m.id)}
                    disabled={busy}
                    className="rounded-xl bg-brand-700 px-4 text-white disabled:opacity-60"
                  >
                    ذخیره
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
