'use client'

import { useEffect, useState } from 'react'

type State = 'checking' | 'unsupported' | 'ios_install' | 'denied' | 'off' | 'on'

function keyBytes(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function subscribeAndSave(reg: ServiceWorkerRegistration) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  if (!pub) throw new Error('missing_key')
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(pub) })
    } catch {
      throw new Error('subscribe_failed')
    }
  }
  const res = await fetch('/api/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sub.toJSON()),
  })
  if (!res.ok) {
    const d = await res.json().catch(() => ({}))
    throw new Error('save_failed:' + (d.error ?? res.status))
  }
}

function explain(e: unknown) {
  const m = e instanceof Error ? e.message : ''
  if (m === 'subscribe_failed')
    return 'گوشی نتوانست به سرویس اعلان وصل شود. اگر VPN دارید روشن کنید و دوباره امتحان کنید. اگر نشد، پیام‌ها را از صفحه‌ی «پیام‌ها» ببینید.'
  if (m === 'missing_key')
    return 'کلید اعلان در برنامه تنظیم نشده است (متغیر NEXT_PUBLIC_VAPID_PUBLIC_KEY در Vercel).'
  if (m.startsWith('save_failed:')) return 'ثبت اعلان روی سرور ناموفق بود: ' + m.replace('save_failed:', '')
  return 'خطای ناشناخته در فعال‌سازی اعلان.'
}

export default function PushToggle() {
  const [state, setState] = useState<State>('checking')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function init() {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
        if (!cancelled) setState(ios ? 'ios_install' : 'unsupported')
        return
      }
      if (Notification.permission === 'denied') {
        if (!cancelled) setState('denied')
        return
      }
      try {
        await navigator.serviceWorker.register('/sw.js')
        const reg = await navigator.serviceWorker.ready
        if (Notification.permission === 'granted') {
          await subscribeAndSave(reg)
          if (!cancelled) setState('on')
        } else if (!cancelled) setState('off')
      } catch {
        if (!cancelled) setState('off')
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [])

  async function enable() {
    setBusy(true)
    setMsg(null)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setState(perm === 'denied' ? 'denied' : 'off')
        return
      }
      const reg = await navigator.serviceWorker.ready
      await subscribeAndSave(reg)
      setState('on')
      setMsg({ ok: true, text: 'اعلان‌ها فعال شد. برای اطمینان «اعلان آزمایشی» را بزنید.' })
    } catch (e) {
      setMsg({ ok: false, text: explain(e) })
    } finally {
      setBusy(false)
    }
  }

  async function test() {
    setBusy(true)
    setMsg(null)
    try {
      const res = await fetch('/api/push/test', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) setMsg({ ok: false, text: data.error || 'ارسال آزمایشی ناموفق بود.' })
      else if (data.sent > 0)
        setMsg({ ok: true, text: 'اعلان آزمایشی فرستاده شد. اگر روی گوشی دیده نشد، برای ما بنویسید.' })
      else setMsg({ ok: false, text: 'ارسال نشد: ' + (data.lastError || 'خطای نامشخص') })
    } catch {
      setMsg({ ok: false, text: 'اتصال برقرار نشد.' })
    } finally {
      setBusy(false)
    }
  }

  if (state === 'checking') return null
  const box = 'rounded-xl bg-brand-50 p-4 text-sm'

  return (
    <div className="space-y-2">
      {state === 'unsupported' && (
        <p className={box}>این مرورگر اعلان را پشتیبانی نمی‌کند. پیام‌ها را از صفحه‌ی «پیام‌ها» ببینید.</p>
      )}
      {state === 'ios_install' && (
        <p className={box}>
          برای دریافت اعلان در آیفون، سایت را با دکمه‌ی اشتراک‌گذاری و «Add to Home Screen» به صفحه‌ی اصلی اضافه کنید و
          از همان‌جا باز کنید. بعد دکمه‌ی فعال‌سازی ظاهر می‌شود.
        </p>
      )}
      {state === 'denied' && (
        <p className={box}>اعلان برای این سایت مسدود شده است. از تنظیمات مرورگر یا گوشی اجازه‌ی اعلان را بدهید.</p>
      )}
      {state === 'off' && (
        <button
          onClick={enable}
          disabled={busy}
          className="w-full rounded-xl bg-brand-700 py-3 font-medium text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {busy ? 'لطفاً صبر کنید…' : 'فعال‌سازی اعلان'}
        </button>
      )}
      {state === 'on' && (
        <div className={`${box} flex items-center justify-between gap-2`}>
          <span>اعلان‌ها روی این دستگاه فعال است.</span>
          <button
            onClick={test}
            disabled={busy}
            className="shrink-0 rounded-xl border border-brand-500 px-3 py-1.5 text-brand-700 hover:bg-brand-100 disabled:opacity-60"
          >
            اعلان آزمایشی
          </button>
        </div>
      )}
      {msg && (
        <p
          role="alert"
          className={`rounded-lg px-3 py-2 text-sm ${msg.ok ? 'bg-brand-100 text-brand-900' : 'bg-red-50 text-red-700'}`}
        >
          {msg.text}
        </p>
      )}
    </div>
  )
}
