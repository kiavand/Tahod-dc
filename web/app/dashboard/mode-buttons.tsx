'use client'

import { useRouter } from 'next/navigation'

export default function ModeButtons({
  memberEnabled,
  teamEnabled,
}: {
  memberEnabled: boolean
  teamEnabled: boolean
}) {
  const router = useRouter()

  function choose(mode: 'member' | 'team') {
    document.cookie = `tahod_mode=${mode}; path=/; SameSite=Lax`
    router.push(mode === 'member' ? '/member' : '/team')
  }

  const base = 'mb-3 block w-full rounded-xl py-3 text-center font-medium'
  const on = 'bg-brand-700 text-white hover:bg-brand-600'
  const off = 'cursor-not-allowed bg-brand-100 text-brand-600'

  return (
    <div>
      <button
        onClick={() => choose('member')}
        disabled={!memberEnabled}
        className={`${base} ${memberEnabled ? on : off}`}
      >
        ورود به عنوان عضو
      </button>
      <button
        onClick={() => choose('team')}
        disabled={!teamEnabled}
        className={`${base} ${teamEnabled ? on : off}`}
      >
        ورود به عنوان معرف / بالاسری
      </button>
      {!teamEnabled && (
        <p className="mb-3 text-xs text-brand-600">
          دکمه‌ی معرف برای شما خاموش است، چون نقش معرف یا بالاسری ندارید.
        </p>
      )}
    </div>
  )
}
