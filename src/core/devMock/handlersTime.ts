import type { MockHandler, MockState, MockTimeEntry, MockTimelineEntry } from './types'
import { asOptStr, asStr, genId, toUtcNoZ } from './helpers'
import {
  mergeMockEntries,
  splitMockEntry,
  upsertMockDayAdjustment,
  upsertMockDayAdjustmentsRange,
} from './handlersTimeHelpers'

type MockEntryExt = MockTimeEntry & { meeting_id?: string | null }
type MockTimelineExt = MockTimelineEntry & { meeting_id: string | null; meeting_name: string | null }

export const toTimelineDto = (state: MockState, entry: MockTimeEntry): MockTimelineExt => {
  const act = state.activities.find((a) => a.id === entry.activity_id)
  const proj = act ? state.projects.find((p) => p.id === act.project_id) : null
  const todo = entry.todo_id ? state.todos.find((t) => t.id === entry.todo_id) : null
  const meetingId = (entry as MockEntryExt).meeting_id ?? null
  const meeting = meetingId ? state.meetings.find((m) => m.id === meetingId) : null
  return {
    id: entry.id, activity_id: entry.activity_id, activity_name: act?.name ?? 'Unbekannt',
    project_name: proj?.name ?? null, project_icon: proj?.icon ?? null,
    activity_color: act?.color ?? '#3b82f6', activity_icon: act?.icon ?? null,
    todo_id: entry.todo_id, todo_title: todo?.title ?? null, todo_gitlab_iid: todo?.gitlab_iid ?? null,
    meeting_id: meetingId, meeting_name: meeting?.name ?? null,
    start_time: entry.start_time, end_time: entry.end_time, note: entry.note,
    activity_custom_fields: act?.custom_fields ?? [],
    tags: state.tags.filter((t) => entry.tag_ids.includes(t.id)), pauses: [...entry.pauses],
  }
}

const toRawEntry = (e: MockTimeEntry) => ({
  id: e.id, activity_id: e.activity_id, start_time: e.start_time, end_time: e.end_time,
  note: e.note, todo_id: e.todo_id, meeting_id: (e as MockEntryExt).meeting_id ?? null,
})

const stopActiveInState = (state: MockState): MockTimeEntry | null => {
  const active = state.entries.find((e) => e.end_time === null)
  if (!active) return null
  const now = toUtcNoZ(new Date())
  active.end_time = now
  for (const p of active.pauses) if (p.end_time === null) p.end_time = now
  for (const todo of state.todos) todo.is_timer_running = false
  return active
}

const createTimeReadHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_active_time_entry: () => { const a = state.entries.find((e) => e.end_time === null); return a ? toRawEntry(a) : null },
  get_active_timeline_entry: () => { const a = state.entries.find((e) => e.end_time === null); return a ? toTimelineDto(state, a) : null },
  get_timeline_entries: (args) => state.entries.slice(0, typeof args.limit === 'number' ? args.limit : 50).map((e) => toTimelineDto(state, e)),
  get_today_time_entries: () => {
    const today = new Date().toISOString().slice(0, 10)
    return state.entries.filter((e) => e.start_time.slice(0, 10) === today).map((e) => toTimelineDto(state, e))
  },
  get_time_entries_in_range: (args) => {
    const start = new Date(asStr(args.start)).getTime()
    const end = new Date(asStr(args.end)).getTime()
    return state.entries.filter((e) => { const ts = new Date(e.start_time).getTime(); return ts >= start && ts <= end }).map((e) => toTimelineDto(state, e))
  },
  get_overtime_balance: () => 5400,
  get_adjacent_time_entries: (args) => {
    const sorted = [...state.entries].sort((a, b) => a.start_time.localeCompare(b.start_time) || a.id.localeCompare(b.id))
    const idx = sorted.findIndex((e) => e.id === args.entryId)
    const prev = idx > 0 ? sorted[idx - 1] : null
    const next = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null
    return { previous: prev ? toTimelineDto(state, prev) : null, next: next ? toTimelineDto(state, next) : null }
  },
  get_day_adjustments_in_range: (args) =>
    state.dayAdjustments.filter((a) => a.date >= asStr(args.startDate) && a.date <= asStr(args.endDate)).sort((a, b) => a.date.localeCompare(b.date)),
})

const createTimeWriteHandlers = (state: MockState): Record<string, MockHandler> => ({
  start_time_entry: (args) => {
    stopActiveInState(state)
    const entry: MockEntryExt = { id: genId('entry'), activity_id: asStr(args.activityId), start_time: toUtcNoZ(new Date()), end_time: null, note: null, todo_id: asOptStr(args.todoId), meeting_id: asOptStr(args.meetingId), tag_ids: [], pauses: [] }
    state.entries.unshift(entry)
    return toRawEntry(entry)
  },
  stop_active_time_entry: () => { const s = stopActiveInState(state); return s ? toRawEntry(s) : null },
  update_time_entry: (args) => {
    const entry = state.entries.find((e) => e.id === args.id)
    if (!entry) return toRawEntry(state.entries[0])
    if (typeof args.activityId === 'string') entry.activity_id = args.activityId
    const links = args.updateLinks === true
    const fallbackMeeting = typeof args.meetingId === 'string' ? args.meetingId : (entry.meeting_id ?? null)
    Object.assign(entry, {
      start_time: asStr(args.startTime, entry.start_time), end_time: asOptStr(args.endTime), note: asOptStr(args.note),
      todo_id: links ? asOptStr(args.todoId) : entry.todo_id,
      meeting_id: links ? asOptStr(args.meetingId) : fallbackMeeting,
    })
    return toRawEntry(entry)
  },
  update_time_entry_note: (args) => { const e = state.entries.find((x) => x.id === args.id); if (e) e.note = asOptStr(args.note) },
  delete_time_entry: (args) => { state.entries = state.entries.filter((e) => e.id !== args.id) },
  create_manual_time_entry: (args) => {
    const actId = asStr(args.activityId)
    const act = state.activities.find((a) => a.id === actId)
    const tagIds = Array.isArray(args.tagIds) ? args.tagIds.map(String) : (act?.default_tags.map((t) => t.id) ?? [])
    const entry: MockEntryExt = { id: genId('entry'), activity_id: actId, start_time: asStr(args.startTime, new Date().toISOString()), end_time: asOptStr(args.endTime), note: asOptStr(args.note), todo_id: asOptStr(args.todoId), meeting_id: asOptStr(args.meetingId), tag_ids: tagIds, pauses: [] }
    state.entries.unshift(entry)
    return toRawEntry(entry)
  },
  add_time_entry_tag: (args) => {
    const entry = state.entries.find((e) => e.id === args.timeEntryId)
    const tagId = asStr(args.tagId)
    if (entry && !entry.tag_ids.includes(tagId)) entry.tag_ids.push(tagId)
  },
  remove_time_entry_tag: (args) => { const e = state.entries.find((x) => x.id === args.timeEntryId); if (e) e.tag_ids = e.tag_ids.filter((id) => id !== args.tagId) },
  start_pause: (args) => {
    const entry = state.entries.find((e) => e.id === args.timeEntryId)
    const open = entry?.pauses.find((p) => p.end_time === null)
    if (open) return open
    const pause = { id: genId('pause'), time_entry_id: asStr(args.timeEntryId), start_time: toUtcNoZ(new Date()), end_time: null, counts_as_work: typeof args.countsAsWork === 'boolean' ? args.countsAsWork : false }
    entry?.pauses.push(pause)
    return pause
  },
  stop_pause: (args) => {
    const pause = state.entries.flatMap((e) => e.pauses).find((p) => p.id === args.id)
    if (pause) pause.end_time = toUtcNoZ(new Date())
    return pause ?? { id: asStr(args.id), time_entry_id: '', start_time: toUtcNoZ(new Date()), end_time: toUtcNoZ(new Date()), counts_as_work: false }
  },
  create_pause: (args) => {
    const entry = state.entries.find((e) => e.id === args.timeEntryId)
    const pause = { id: genId('pause'), time_entry_id: asStr(args.timeEntryId), start_time: asStr(args.startTime, toUtcNoZ(new Date())), end_time: asOptStr(args.endTime), counts_as_work: typeof args.countsAsWork === 'boolean' ? args.countsAsWork : false }
    entry?.pauses.push(pause)
    return pause
  },
  update_pause: (args) => {
    const pause = state.entries.flatMap((e) => e.pauses).find((p) => p.id === args.id)
    if (pause) Object.assign(pause, { start_time: asStr(args.startTime, pause.start_time), end_time: asOptStr(args.endTime), ...(typeof args.countsAsWork === 'boolean' ? { counts_as_work: args.countsAsWork } : {}) })
    return pause
  },
  delete_pause: (args) => { for (const entry of state.entries) entry.pauses = entry.pauses.filter((p) => p.id !== args.id) },
  process_contiguous_entries: (args) => mergeMockEntries(state, args),
  split_time_entry: (args) => splitMockEntry(state, args),
  upsert_day_adjustment: (args) => upsertMockDayAdjustment(state, asStr(args.date), typeof args.targetMinutes === 'number' ? args.targetMinutes : 0, asOptStr(args.note)),
  upsert_day_adjustments_range: (args) => upsertMockDayAdjustmentsRange(state, args),
  delete_day_adjustment: (args) => { const d = asStr(args.date); state.dayAdjustments = state.dayAdjustments.filter((a) => a.date !== d) },
})

export const createTimeHandlers = (state: MockState): Record<string, MockHandler> => ({
  ...createTimeReadHandlers(state),
  ...createTimeWriteHandlers(state),
})
