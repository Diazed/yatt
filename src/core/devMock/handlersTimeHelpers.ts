import type { MockState, MockTimeEntry } from './types'
import { asOptStr, asStr, genId } from './helpers'

type MockEntryExt = MockTimeEntry & { meeting_id?: string | null }

export const upsertMockDayAdjustment = (
  state: MockState,
  date: string,
  targetMinutes: number,
  note: string | null
) => {
  const existing = state.dayAdjustments.find((a) => a.date === date)
  if (existing) return Object.assign(existing, { target_minutes: targetMinutes, note })
  const created = { id: genId('adj'), date, target_minutes: targetMinutes, note }
  state.dayAdjustments.push(created)
  return created
}

export const upsertMockDayAdjustmentsRange = (state: MockState, args: Record<string, unknown>) => {
  const start = new Date(`${asStr(args.startDate)}T00:00:00`)
  const end = new Date(`${asStr(args.endDate)}T00:00:00`)
  const mins = typeof args.targetMinutes === 'number' ? args.targetMinutes : 0
  const note = asOptStr(args.note)
  const skipZero = args.skipZeroTargetDays !== false && start < end
  const results = []
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    if (skipZero && (d.getDay() === 0 || d.getDay() === 6)) continue
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    results.push(upsertMockDayAdjustment(state, `${yyyy}-${mm}-${dd}`, mins, note))
  }
  return results
}

export const splitMockEntry = (state: MockState, args: Record<string, unknown>) => {
  const idx = state.entries.findIndex((e) => e.id === args.entryId)
  const orig = state.entries[idx]
  const segs = Array.isArray(args.segments) ? (args.segments as Record<string, unknown>[]) : []
  if (!orig || segs.length === 0) return
  const created: MockEntryExt[] = segs.map((s) => {
    const id = genId('entry')
    const ps = Array.isArray(s.pauses) ? (s.pauses as Record<string, unknown>[]) : []
    return {
      id, activity_id: asStr(s.activity_id, orig.activity_id), start_time: asStr(s.start_time), end_time: asOptStr(s.end_time),
      note: orig.note, todo_id: 'todo_id' in s ? asOptStr(s.todo_id) : orig.todo_id,
      meeting_id: 'meeting_id' in s ? asOptStr(s.meeting_id) : (orig.meeting_id ?? null),
      tag_ids: Array.isArray(s.tag_ids) ? s.tag_ids.map(String) : [],
      pauses: ps.map((p) => ({
        id: genId('pause'), time_entry_id: id, start_time: asStr(p.start_time), end_time: asOptStr(p.end_time),
        counts_as_work: typeof p.counts_as_work === 'boolean' ? p.counts_as_work : false,
      })),
    }
  })
  state.entries.splice(idx, 1, ...created)
}

export const mergeMockEntries = (state: MockState, args: Record<string, unknown>) => {
  const ids = Array.isArray(args.entryIds) ? args.entryIds.map(String) : []
  const matched = state.entries.filter((e) => ids.includes(e.id)).sort((a, b) => a.start_time.localeCompare(b.start_time))
  if (matched.length < 2) return
  const first = matched[0]
  const last = matched[matched.length - 1]
  first.end_time = last.end_time
  first.pauses = matched.flatMap((e) => e.pauses)
  first.tag_ids = Array.from(new Set(matched.flatMap((e) => e.tag_ids)))
  const removeIds = new Set(matched.slice(1).map((e) => e.id))
  state.entries = state.entries.filter((e) => !removeIds.has(e.id))
}
