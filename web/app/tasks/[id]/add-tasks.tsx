'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { fa } from '@/lib/time'
import { taskError } from '@/lib/task-errors'

export default function AddTasks({ memberId }: { memberId: string }) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function add() {
    const titles = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    if (titles.length === 0) {
      setMsg({ ok: false, text: 'حداقل یک تعهد بنویسید.' })
      return
    }
    setBusy(true)
    setMsg(null)
    const { error } = await createClient().rpc('add_tasks', { p_member: memberId, p_titles: titles })
    setBusy(false)
    if (error) {
      setMsg({ ok: false, text: taskError(error.message) })
      return
    }
    setText('')
    setMsg({ ok: true, text: `${fa(titles.length)} تعهد ثبت شد.` })
    router.refresh()
  }

  return (
    <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-brand-200">
      <h2 className="font-bold text-brand-700">افزودن تعهد جدید</h2>
      <p className="text-xs text-brand-600">هر خط یک تعهد. بعد از ثبت، عضو می‌تواند آن‌ها را تیک بزند.</p>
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
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder={'مثال:\nمطالعه‌ی فصل سوم\nتماس با ۵ مشتری'}
        className="w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500"
      />
      <button
        onClick={add}
        disabled={busy}
        className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
      >
        {busy ? 'لطفاً صبر کنید…' : 'ثبت تعهدها'}
      </button>
    </section>
  )
}
