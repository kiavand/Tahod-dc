'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Candidate = { id: string; full_name: string }

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

export default function AddMemberForm({ candidates }: { candidates: Candidate[] }) {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const d = new FormData(form)
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch('/api/team/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: d.get('full_name'),
          username: d.get('username'),
          password: d.get('password'),
          phone: d.get('phone'),
          introducer_id: d.get('introducer_id'),
          level: d.get('level'),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || 'خطایی رخ داد.' })
        return
      }
      setMsg({ ok: true, text: 'ساخته شد و در پنل شما و پنل معرفش دیده می‌شود. نام‌کاربری و رمز را به خودش بدهید.' })
      form.reset()
      router.refresh()
    } catch {
      setMsg({ ok: false, text: 'اتصال برقرار نشد.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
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

      <label className="block text-xs text-brand-600">سطح</label>
      <select name="level" defaultValue="member" className={inputCls}>
        <option value="member">عضو</option>
        <option value="introducer">معرف (می‌تواند معرف عضوها باشد)</option>
        <option value="supervisor">بالاسری (با همه‌ی اجازه‌های من)</option>
      </select>

      <label className="block text-xs text-brand-600">معرف او</label>
      <select name="introducer_id" defaultValue="self" className={inputCls}>
        <option value="self">خودم (بالاسری مسئول، معرف هم هستم)</option>
        {candidates.map((c) => (
          <option key={c.id} value={c.id}>
            {c.full_name}
          </option>
        ))}
      </select>

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
      >
        {busy ? 'لطفاً صبر کنید…' : 'ساخت'}
      </button>
    </form>
  )
}
