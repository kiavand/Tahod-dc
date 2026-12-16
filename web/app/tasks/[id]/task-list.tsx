'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { fa } from '@/lib/time'
import { taskError } from '@/lib/task-errors'

export type TaskRow = { id: string; title: string; done: boolean }

const inputCls =
  'w-full rounded-xl border border-brand-200 bg-white px-3 py-2.5 outline-none focus:border-brand-500'

export default function TaskList({
  current,
  carried,
  canManage,
}: {
  current: TaskRow[]
  carried: TaskRow[]
  canManage: boolean
}) {
  const router = useRouter()
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true)
    setMsg(null)
    const { error } = await fn()
    setBusy(false)
    if (error) {
      setMsg(taskError(error.message))
      return false
    }
    router.refresh()
    return true
  }

  async function saveEdit(id: string) {
    const ok = await run(() => createClient().rpc('update_task', { p_id: id, p_title: editText }))
    if (ok) setEditId(null)
  }

  async function remove(t: TaskRow) {
    if (!window.confirm(`تعهد «${t.title}» حذف شود؟ (در سوابق ثبت می‌ماند)`)) return
    await run(() => createClient().rpc('remove_task', { p_id: t.id }))
  }

  const row = (t: TaskRow) => (
    <div key={t.id} className="rounded-xl bg-white p-3 ring-1 ring-brand-200">
      {editId === t.id ? (
        <div className="space-y-2">
          <input value={editText} onChange={(e) => setEditText(e.target.value)} className={inputCls} />
          <div className="flex gap-2">
            <button
              onClick={() => saveEdit(t.id)}
              disabled={busy}
              className="rounded-xl bg-brand-700 px-4 py-1.5 text-sm text-white disabled:opacity-60"
            >
              ذخیره
            </button>
            <button
              onClick={() => setEditId(null)}
              className="rounded-xl border border-brand-200 px-4 py-1.5 text-sm"
            >
              انصراف
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <div className="flex gap-2">
            <span className={t.done ? 'text-brand-700' : 'text-brand-600'}>{t.done ? '✓' : '○'}</span>
            <span className={t.done ? 'text-brand-600 line-through' : ''}>{t.title}</span>
          </div>
          {canManage && (
            <div className="flex shrink-0 gap-2">
              <button
                onClick={() => {
                  setEditId(t.id)
                  setEditText(t.title)
                }}
                className="rounded-lg border border-brand-500 px-2.5 py-1 text-xs text-brand-700 hover:bg-brand-100"
              >
                ویرایش
              </button>
              <button
                onClick={() => remove(t)}
                disabled={busy}
                className="rounded-lg border border-red-300 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-60"
              >
                حذف
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      {msg && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {msg}
        </p>
      )}
      <section className="space-y-2">
        <h2 className="font-bold text-brand-700">تعهدهای این هفته ({fa(current.length)})</h2>
        {current.length === 0 && <p className="text-sm text-brand-600">برای این هفته تعهدی ثبت نشده است.</p>}
        {current.map(row)}
      </section>
      {carried.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-bold text-brand-700">منتقل‌شده از هفته‌های قبل ({fa(carried.length)})</h2>
          {carried.map(row)}
        </section>
      )}
    </div>
  )
}
