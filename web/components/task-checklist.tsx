'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { fa } from '@/lib/time'
import { taskError } from '@/lib/task-errors'

export type TaskItem = { id: string; title: string; done: boolean }

export default function TaskChecklist({ current, carried }: { current: TaskItem[]; carried: TaskItem[] }) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  async function toggle(t: TaskItem) {
    setBusyId(t.id)
    setMsg(null)
    const { error } = await createClient().rpc('toggle_task', { p_id: t.id, p_done: !t.done })
    setBusyId(null)
    if (error) {
      setMsg(taskError(error.message))
      return
    }
    router.refresh()
  }

  const all = [...current, ...carried]
  const doneCount = all.filter((t) => t.done).length

  const row = (t: TaskItem) => (
    <label
      key={t.id}
      className={`flex items-start gap-3 rounded-xl p-3 ring-1 ${
        t.done ? 'bg-brand-50 ring-brand-200' : 'bg-white ring-brand-200'
      }`}
    >
      <input
        type="checkbox"
        checked={t.done}
        disabled={busyId === t.id}
        onChange={() => toggle(t)}
        className="mt-1 h-5 w-5 shrink-0"
      />
      <span className={t.done ? 'text-brand-600 line-through' : ''}>{t.title}</span>
    </label>
  )

  return (
    <section className="space-y-3">
      <h2 className="font-bold text-brand-700">تعهدهای من</h2>
      {msg && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {msg}
        </p>
      )}
      {all.length === 0 && (
        <p className="rounded-xl bg-brand-50 p-4 text-sm text-brand-600">
          هنوز تعهدی ثبت نشده است. بعد از جلسه، بالاسری مسئول تعهدهای هفته را می‌نویسد.
        </p>
      )}
      {all.length > 0 && (
        <p className="text-sm text-brand-600">
          {fa(doneCount)} از {fa(all.length)} انجام شده است. فقط کارهای انجام‌شده را تیک بزنید.
        </p>
      )}
      {current.length > 0 && <div className="space-y-2">{current.map(row)}</div>}
      {carried.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">منتقل‌شده از هفته‌های قبل</p>
          {carried.map(row)}
        </div>
      )}
    </section>
  )
}
