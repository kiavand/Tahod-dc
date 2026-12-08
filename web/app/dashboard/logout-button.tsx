'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LogoutButton() {
  const router = useRouter()

  async function onClick() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <button
      onClick={onClick}
      className="rounded-xl border border-brand-500 px-4 py-2 text-brand-700 hover:bg-brand-100"
    >
      خروج
    </button>
  )
}
