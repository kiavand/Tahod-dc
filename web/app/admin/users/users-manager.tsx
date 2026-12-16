'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type U = {
  id: string
  full_name: string
  username: string
  role: string
  phone: string | null
  is_active: boolean
}

const roleLabels: Record<string, string> = {
  super_admin: 'مدیر کل',
  supervisor: 'بالاسری',
  member: 'عضو',
}

const inputCls =
  'w-full rounded-xl border border-brand-200 px-3 py-2.5 outline-none focus:border-brand-500 disabled:bg-brand-50 disabled:text-brand-600'

export default function UsersManager({ users, currentId }: { users: U[]; currentId: string }) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [resetFor, setResetFor] = useState<string | null>(null)
  const [editFor, setEditFor] = useState<string | null>(null)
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

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const d = new FormData(form)
    const ok = await call(
      '/api/admin/users',
      'POST',
      {
        full_name: d.get('full_name'),
        username: d.get('username'),
        password: d.get('password'),
        role: d.get('role'),
        phone: d.get('phone'),
      },
      'کاربر ساخته شد.'
    )
    if (ok) form.reset()
  }

  async function toggleActive(u: U) {
    const text = u.is_active
      ? `حساب «${u.full_name}» غیرفعال شود؟`
      : `حساب «${u.full_name}» فعال شود؟`
    if (!window.confirm(text)) return
    await call(
      `/api/admin/users/${u.id}`,
      'PATCH',
      { is_active: !u.is_active },
      u.is_active ? 'حساب غیرفعال شد.' : 'حساب فعال شد.'
    )
  }

  async function removeUser(u: U) {
    if (
      !window.confirm(
        `کاربر «${u.full_name}» حذف شود؟ دیگر نمی‌تواند وارد برنامه شود، ارتباط‌های فعالش پایان می‌یابد و جلسه‌های آینده‌اش لغو می‌شود. سوابق می‌ماند.`
      )
    )
      return
    await call(`/api/admin/users/${u.id}`, 'DELETE', {}, 'کاربر حذف شد.')
  }

  async function savePassword(id: string) {
    const ok = await call(`/api/admin/users/${id}`, 'PATCH', { password: newPass }, 'رمز جدید ثبت شد.')
    if (ok) {
      setResetFor(null)
      setNewPass('')
    }
  }

  async function saveEdit(e: React.FormEvent<HTMLFormElement>, u: U) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const body: Record<string, unknown> = {
      full_name: d.get('full_name'),
      phone: d.get('phone'),
    }
    if (d.get('username') !== null) body.username = d.get('username')
    if (d.get('role') !== null) body.role = d.get('role')
    const ok = await call(`/api/admin/users/${u.id}`, 'PATCH', body, 'اطلاعات ذخیره شد.')
    if (ok) setEditFor(null)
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
        <h2 className="font-bold text-brand-700">ساخت کاربر جدید</h2>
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
        <select name="role" defaultValue="member" className={inputCls}>
          <option value="member">عضو</option>
          <option value="supervisor">بالاسری</option>
        </select>
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {busy ? 'لطفاً صبر کنید…' : 'ساخت کاربر'}
        </button>
        <p className="text-xs text-brand-600">
          رمز اولیه را به خود کاربر بدهید. بعداً می‌تواند عوضش کند.
        </p>
      </form>

      <div className="space-y-3">
        <h2 className="font-bold text-brand-700">کاربران ({users.length})</h2>
        {users.map((u) => (
          <div key={u.id} className="rounded-2xl bg-white p-4 ring-1 ring-brand-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">{u.full_name}</p>
                <p dir="ltr" className="text-right text-sm text-brand-600">
                  {u.username}
                </p>
                {u.phone && (
                  <p dir="ltr" className="text-right text-sm text-brand-600">
                    {u.phone}
                  </p>
                )}
              </div>
              <div className="text-left text-sm">
                <p>{roleLabels[u.role] ?? u.role}</p>
                <p className={u.is_active ? 'text-brand-600' : 'text-red-600'}>
                  {u.is_active ? 'فعال' : 'غیرفعال'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => setEditFor(editFor === u.id ? null : u.id)}
                className="rounded-xl border border-brand-500 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
              >
                ویرایش
              </button>
              {u.role !== 'super_admin' && (
                <Link
                  href={`/tasks/${u.id}`}
                  className="rounded-xl border border-brand-500 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100"
                >
                  سطح و تنظیمات
                </Link>
              )}
              {u.id !== currentId && (
                <>
                  <button
                    onClick={() => toggleActive(u)}
                    disabled={busy}
                    className="rounded-xl border border-brand-500 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100 disabled:opacity-60"
                  >
                    {u.is_active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                  </button>
                  <button
                    onClick={() => {
                      setResetFor(resetFor === u.id ? null : u.id)
                      setNewPass('')
                    }}
                    className="rounded-xl border border-brand-200 px-3 py-1.5 text-sm hover:bg-brand-50"
                  >
                    رمز جدید
                  </button>
                  <button
                    onClick={() => removeUser(u)}
                    disabled={busy}
                    className="rounded-xl border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    حذف کاربر
                  </button>
                </>
              )}
            </div>

            {editFor === u.id && (
              <form
                onSubmit={(e) => saveEdit(e, u)}
                className="mt-3 space-y-2 rounded-xl bg-brand-50 p-3"
              >
                <input name="full_name" defaultValue={u.full_name} required className={inputCls} />
                <input
                  name="username"
                  defaultValue={u.username}
                  dir="ltr"
                  autoCapitalize="none"
                  disabled={u.role === 'super_admin'}
                  className={`${inputCls} text-left`}
                />
                <input
                  name="phone"
                  defaultValue={u.phone ?? ''}
                  placeholder="تلفن"
                  dir="ltr"
                  className={`${inputCls} text-left`}
                />
                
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

            {resetFor === u.id && (
              <div className="mt-3 flex gap-2">
                <input
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="رمز جدید"
                  dir="ltr"
                  className={`${inputCls} text-left`}
                />
                <button
                  onClick={() => savePassword(u.id)}
                  disabled={busy}
                  className="rounded-xl bg-brand-700 px-4 text-white disabled:opacity-60"
                >
                  ذخیره
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
