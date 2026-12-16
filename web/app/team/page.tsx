import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireSupervisor } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCycle } from '@/lib/cycle'
import { dayKey, timeRange } from '@/lib/time'
import { btn, btnPrimary } from '@/lib/ui'
import type { MeetingRow } from '@/lib/meetings'
import PushToggle from '@/components/push-toggle'
import LogoutButton from '../dashboard/logout-button'
import TeamSummary from './team-summary'

type Card = { id: string; name: string; active: boolean; sub: string | null }
type Group = { key: string; title: string; cards: Card[] }

function Grid({ cards }: { cards: Card[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map((c) => (
        <Link
          key={c.id}
          href={`/tasks/${c.id}`}
          className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl p-3 text-center ring-1 ring-brand-200 hover:bg-brand-50 ${
            c.active ? 'bg-white' : 'bg-brand-100 opacity-70'
          }`}
        >
          <span className="text-base font-bold text-brand-900">{c.name}</span>
          {c.sub && <span className="whitespace-pre-line text-xs text-brand-600">{c.sub}</span>}
          {!c.active && <span className="text-xs text-red-700">غیرفعال</span>}
        </Link>
      ))}
    </div>
  )
}

export default async function TeamPage() {
  const me = await requireSupervisor()
  if (!me) redirect('/dashboard')
  const isResp = me.role === 'supervisor'
  const db = createAdminClient()

  const { data: mine } = await db
    .from('supervisor_assignments')
    .select('member_id, is_primary, is_introducer')
    .eq('supervisor_id', me.id)
    .is('ended_at', null)

  const respIds = (mine ?? []).filter((a) => a.is_primary).map((a) => a.member_id as string)
  const introIds = (mine ?? [])
    .filter((a) => a.is_introducer && !a.is_primary)
    .map((a) => a.member_id as string)
  const allIds = Array.from(new Set([...respIds, ...introIds]))

  const nameOf = new Map<string, string>()
  const activeOf = new Map<string, boolean>()
  const respOf = new Map<string, string>()
  const introOf = new Map<string, string>()

  if (allIds.length > 0) {
    const { data: links } = await db
      .from('supervisor_assignments')
      .select('member_id, supervisor_id, is_primary, is_introducer')
      .in('member_id', allIds)
      .is('ended_at', null)
    for (const l of links ?? []) {
      if (l.is_primary) respOf.set(l.member_id as string, l.supervisor_id as string)
      if (l.is_introducer) introOf.set(l.member_id as string, l.supervisor_id as string)
    }
    const peopleIds = Array.from(
      new Set([...allIds, ...Array.from(respOf.values()), ...Array.from(introOf.values())])
    )
    const { data: profs } = await db
      .from('profiles')
      .select('id, full_name, is_active')
      .in('id', peopleIds)
      .is('deleted_at', null)
    for (const p of profs ?? []) {
      nameOf.set(p.id as string, p.full_name as string)
      activeOf.set(p.id as string, Boolean(p.is_active))
    }
  }

  const groupsMap = new Map<string, Group>()
  for (const id of respIds) {
    const name = nameOf.get(id)
    if (!name) continue
    const intro = introOf.get(id) ?? 'none'
    const title =
      intro === 'none'
        ? 'بدون معرف'
        : intro === me.id
          ? 'معرف: خودم'
          : `معرف: ${nameOf.get(intro) ?? 'نامشخص'}`
    const g = groupsMap.get(intro) ?? { key: intro, title, cards: [] }
    g.cards.push({ id, name, active: activeOf.get(id) ?? true, sub: null })
    groupsMap.set(intro, g)
  }
  const rank = (g: Group) => (g.key === me.id ? 0 : g.key === 'none' ? 2 : 1)
  const groups = Array.from(groupsMap.values()).sort(
    (a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, 'fa')
  )
  for (const g of groups) g.cards.sort((a, b) => a.name.localeCompare(b.name, 'fa'))

  // زمان جلسه‌ی این هفته‌ی اعضایی که من معرفی کرده‌ام
  const supabase = await createClient()
  const cycle = await getCycle(supabase)
  const meetingOf = new Map<string, MeetingRow>()
  if (cycle && introIds.length > 0) {
    const now = Date.now()
    const { data: ms } = await supabase.rpc('get_my_meetings', {
      p_from: new Date(now - 2 * 86400000).toISOString(),
      p_to: new Date(now + 9 * 86400000).toISOString(),
    })
    for (const m of (ms ?? []) as MeetingRow[]) {
      if (dayKey(m.start_at) === cycle.saturday && m.status === 'scheduled' && m.my_roles.includes('introducer')) {
        meetingOf.set(m.member_id, m)
      }
    }
  }

  const introCards: Card[] = introIds
    .filter((id) => nameOf.has(id))
    .map((id) => {
      const m = meetingOf.get(id)
      return {
        id,
        name: nameOf.get(id) as string,
        active: activeOf.get(id) ?? true,
        sub:
          `بالاسری مسئول: ${nameOf.get(respOf.get(id) ?? '') ?? '—'}\n` +
          (m ? `جلسه: ${timeRange(m.start_at, m.end_at)}` : 'جلسه‌ی این هفته ثبت نشده'),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'fa'))

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-brand-700">{isResp ? 'تیم من' : 'پنل معرف'}</h1>
          <p className="text-sm text-brand-600">{me.full_name}</p>
        </div>
        {isResp && (
          <Link
            href="/team/add"
            className="flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl bg-brand-700 text-white shadow-sm hover:bg-brand-600"
          >
            <span className="text-3xl leading-none">+</span>
            <span className="text-sm font-medium">افزودن عضو</span>
          </Link>
        )}
      </div>

      {isResp && (
        <Link
          href="/team/availability"
          className="mb-6 block rounded-2xl bg-brand-100 py-4 text-center text-lg font-bold text-brand-900 ring-1 ring-brand-500 hover:bg-brand-200"
        >
          ساعت‌های آزاد شنبه
        </Link>
      )}

      {groups.map((g) => (
        <section key={g.key} className="mb-6 space-y-3">
          <h2 className="font-bold text-brand-700">
            {g.title} ({g.cards.length.toLocaleString('fa-IR')})
          </h2>
          <Grid cards={g.cards} />
        </section>
      ))}

      {introCards.length > 0 && (
        <section className="mb-6 space-y-3">
          <h2 className="font-bold text-brand-700">
            اعضایی که من معرفی کرده‌ام ({introCards.length.toLocaleString('fa-IR')})
          </h2>
          <Grid cards={introCards} />
        </section>
      )}

      {groups.length === 0 && introCards.length === 0 && (
        <p className="mb-6 rounded-2xl bg-white p-5 text-sm text-brand-600 ring-1 ring-brand-200">
          {isResp ? 'هنوز عضوی ندارید. با دکمه‌ی «افزودن عضو» شروع کنید.' : 'هنوز عضوی را معرفی نکرده‌اید.'}
        </p>
      )}

      {isResp && <TeamSummary userId={me.id} />}

      <div className="mb-4">
        <PushToggle />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Link href="/team/meetings" className={btnPrimary}>
          جلسه‌های شنبه
        </Link>
        <Link href="/notifications" className={btn}>
          پیام‌ها
        </Link>
        {me.role === 'member' && (
          <Link href="/dashboard?switch=1" className={btn}>
            تغییر حالت ورود
          </Link>
        )}
        <div className="flex">
          <LogoutButton />
        </div>
      </div>
    </main>
  )
}
