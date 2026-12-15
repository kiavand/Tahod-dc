export type MeetingRow = {
  id: string
  start_at: string
  end_at: string
  status: 'scheduled' | 'cancelled' | 'completed' | 'no_show'
  location_or_link: string | null
  cancel_reason: string | null
  member_id: string
  member_name: string
  responsible_id: string | null
  responsible_name: string | null
  introducer_id: string | null
  introducer_name: string | null
  introducer_attends: boolean
  my_roles: string[]
  request_id: string | null
  request_kind: 'two_hours' | 'no_introducer' | null
}

export type BookingOption = {
  state: 'no_supervisor' | 'has_meeting' | 'not_open' | 'closed' | 'open'
  saturday: string
  opens_at: string
  closes_at: string
  slot_hour: number | null
  slot_start: string | null
  slot_end: string | null
  mode: 'both' | 'intro_informed' | 'solo' | 'request' | null
  can_two: boolean | null
}

export const hoursOf = (m: { start_at: string; end_at: string }) =>
  Math.round((new Date(m.end_at).getTime() - new Date(m.start_at).getTime()) / 3600000)
