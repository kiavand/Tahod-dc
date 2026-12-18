import { dayLabel, fa, minutesOf, timeLabel } from '@/lib/time'

type P = Record<string, unknown>
export type Message = { title: string; body: string; url: string }

const s = (v: unknown) => (typeof v === 'string' ? v : '')
const n = (v: unknown) => (typeof v === 'number' ? v : 0)
const when = (v: unknown) => {
  const iso = s(v)
  return iso ? `${dayLabel(iso)} ساعت ${timeLabel(minutesOf(iso))}` : ''
}
const hhmm = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return timeLabel(h * 60 + (m || 0))
}
const place = (v: unknown) => (s(v) ? ` محل: ${s(v)}` : '')

export function buildMessage(kind: string, p: P): Message {
  switch (kind) {
    case 'avail_reminder':
      return {
        title: 'ثبت ساعت‌های آزاد',
        body: `ساعت‌های آزاد شنبه را هنوز ثبت نکرده‌اید. مهلت: جمعه ساعت ${hhmm(s(p.deadline) || '16:30')}.`,
        url: '/team/availability',
      }
    case 'meeting_reminder': {
      const head = p.is_member ? 'جلسه‌ی شما' : `جلسه با ${s(p.member_name)}`
      return {
        title: 'یادآوری جلسه',
        body: `${head} ${fa(n(p.minutes))} دقیقه‌ی دیگر (${when(p.start_at)}) شروع می‌شود.${place(p.place)}`,
        url: p.is_member ? '/member' : '/team/meetings',
      }
    }
    case 'task_reminder': {
      const titles = Array.isArray(p.titles) ? p.titles.map(String) : []
      const total = n(p.total)
      const rest = total - titles.length
      return {
        title: 'تعهدهای باقی‌مانده',
        body:
          `${fa(total)} تعهد باقی مانده است:\n` +
          titles.map((t) => `• ${t}`).join('\n') +
          (rest > 0 ? `\nو ${fa(rest)} مورد دیگر` : ''),
        url: '/member',
      }
    }
    case 'coordination': {
      const names = Array.isArray(p.names) ? p.names.map(String) : []
      if (s(p.to) === 'introducer') {
        return {
          title: 'هماهنگی جلسه‌ی شنبه',
          body: `برای ${names.join('، ')}${n(p.more) > 0 ? ` و ${fa(n(p.more))} نفر دیگر` : ''} هنوز جلسه‌ی تعهد و برنامه‌ریزی شنبه هماهنگ نشده است.`,
          url: '/team',
        }
      }
      return {
        title: 'هماهنگی جلسه‌ی شنبه',
        body: p.open
          ? 'جلسه‌ی تعهد و برنامه‌ریزی شنبه‌ی شما هنوز ثبت نشده است. وارد برنامه شوید و ساعت را انتخاب کنید.'
          : `ساعت‌های بالاسری مسئول شما ثبت شده است. با او هماهنگ کنید؛ رزرو در برنامه از جمعه ساعت ${hhmm(s(p.opens) || '16:30')} باز می‌شود.`,
        url: '/member',
      }
    }
    case 'request_new':
      return {
        title: 'درخواست جدید',
        body:
          s(p.kind) === 'two_hours'
            ? `${s(p.member_name)} برای ${when(p.start_at)} درخواست جلسه‌ی ۲ ساعته داده است.`
            : `${s(p.member_name)} برای ${when(p.start_at)} درخواست جلسه بدون معرف داده است.`,
        url: '/team/meetings',
      }
    case 'request_decided': {
      const two = s(p.kind) === 'two_hours'
      const st = s(p.status)
      let body = ''
      if (two) {
        body =
          st === 'approved'
            ? 'جلسه‌ی شما ۲ ساعته شد.'
            : st === 'rejected'
              ? 'درخواست ۲ ساعته رد شد؛ جلسه ۱ ساعته می‌ماند.'
              : 'پاسخی نرسید؛ جلسه ۱ ساعته می‌ماند.'
      } else {
        body =
          st === 'approved'
            ? 'درخواست شما تأیید شد و جلسه ثبت شد.'
            : st === 'rejected'
              ? 'درخواست رد شد و رزرو لغو شد. ساعت دیگری انتخاب کنید یا با بالاسری مسئول تماس بگیرید.'
              : 'پاسخی از بالاسری مسئول نرسید و رزرو لغو شد. با او تماس بگیرید.'
      }
      return { title: 'نتیجه‌ی درخواست', body, url: '/member' }
    }
    case 'meeting_set': {
      const role = s(p.role)
      if (role === 'member')
        return { title: 'جلسه ثبت شد', body: `جلسه‌ی شما برای ${when(p.start_at)} ثبت شد.${place(p.place)}`, url: '/member' }
      if (role === 'responsible')
        return {
          title: 'جلسه‌ی جدید',
          body: `جلسه با ${s(p.member_name)} برای ${when(p.start_at)} ثبت شد.${place(p.place)}`,
          url: '/team/meetings',
        }
      return {
        title: 'زمان جلسه',
        body:
          `جلسه‌ی ${s(p.member_name)}: ${when(p.start_at)}.${place(p.place)}` +
          (p.attends ? '' : ' (حضور ندارید؛ فقط اطلاع)'),
        url: '/team/meetings',
      }
    }
    case 'meeting_cancelled':
      return {
        title: 'جلسه لغو شد',
        body: `جلسه‌ی ${s(p.member_name)} (${when(p.start_at)}) لغو شد.${s(p.reason) ? ` دلیل: ${s(p.reason)}` : ''}`,
        url: '/dashboard',
      }
    default:
      return { title: 'تعهد و برنامه‌ریزی', body: 'پیام جدید', url: '/dashboard' }
  }
}
