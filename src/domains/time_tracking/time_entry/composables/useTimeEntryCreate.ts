import { computed, ref, watch } from 'vue'
import { createManualTimeEntry, type TimelineEntryDto } from '../../api'
import { parseUtcMs } from '../../composables/timeDurationHelpers'
import {
  findNeighborsForWindow,
  findOverlappingEntry,
} from './timeEntryContextHelpers'

export interface OpenCreateOptions {
  startTime?: string
  endTime?: string
  allEntries?: TimelineEntryDto[]
  gapStart?: string
  gapEnd?: string
}

const toLocalDateStr = (ms: number): string => {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const replaceLocalDate = (iso: string, dateStr: string): string => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(parseUtcMs(iso))
  dt.setFullYear(y, m - 1, d)
  return dt.toISOString().slice(0, 19)
}

const submitCreate = async (payload: {
  activityId: string
  startTime: string
  endTime: string
  note: string
  todoId: string | null
  meetingId: string | null
  tagIds: string[]
}) => {
  const res = await createManualTimeEntry({
    ...payload,
    note: payload.note.trim() ? payload.note : null,
  })()
  if (res._tag !== 'Right') return false
  window.dispatchEvent(new CustomEvent('timer-updated'))
  window.dispatchEvent(new CustomEvent('todos-updated'))
  window.dispatchEvent(new CustomEvent('timeline-updated'))
  return true
}

const createRangeActions = (ctx: {
  startTime: { value: string }
  endTime: { value: string }
  gapStart: { value: string | null }
  gapEnd: { value: string | null }
  previousEntry: { value: TimelineEntryDto | null }
  nextEntry: { value: TimelineEntryDto | null }
}) => ({
  applyDurationMinutes: (minutes: number) => {
    if (ctx.startTime.value) ctx.endTime.value = new Date(parseUtcMs(ctx.startTime.value) + minutes * 60000).toISOString().slice(0, 19)
  },
  fillWholeGap: () => {
    if (ctx.gapStart.value && ctx.gapEnd.value) {
      ctx.startTime.value = ctx.gapStart.value
      ctx.endTime.value = ctx.gapEnd.value
    }
  },
  snapToPrevious: () => { if (ctx.previousEntry.value?.end_time) ctx.startTime.value = ctx.previousEntry.value.end_time },
  snapToNext: () => { if (ctx.nextEntry.value) ctx.endTime.value = ctx.nextEntry.value.start_time },
  handleDragRange: (p: { startTime: string; endTime: string | null }) => {
    ctx.startTime.value = p.startTime
    if (p.endTime) ctx.endTime.value = p.endTime
  },
})

export const useTimeEntryCreate = (onCreated: () => void) => {
  const dialogOpen = ref(false)
  const allEntries = ref<TimelineEntryDto[]>([])
  const activityId = ref<string | null>(null)
  const todoId = ref<string | null>(null)
  const meetingId = ref<string | null>(null)
  const selectedTags = ref<string[]>([])
  const note = ref('')
  const date = ref(toLocalDateStr(Date.now()))
  const startTime = ref('')
  const endTime = ref('')
  const gapStart = ref<string | null>(null)
  const gapEnd = ref<string | null>(null)
  const isSaving = ref(false)

  const open = (opts: OpenCreateOptions = {}) => {
    allEntries.value = opts.allEntries ?? []
    gapStart.value = opts.gapStart ?? null
    gapEnd.value = opts.gapEnd ?? null
    const nowMs = Math.floor(Date.now() / 60000) * 60000
    const sIso = opts.startTime ?? opts.gapStart ?? new Date(nowMs - 30 * 60000).toISOString().slice(0, 19)
    const eIso = opts.endTime ?? opts.gapEnd ?? new Date(nowMs).toISOString().slice(0, 19)
    startTime.value = sIso
    endTime.value = eIso
    date.value = toLocalDateStr(parseUtcMs(sIso))
    activityId.value = null
    todoId.value = null
    meetingId.value = null
    selectedTags.value = []
    note.value = ''
    dialogOpen.value = true
  }

  watch(date, (newDate) => {
    if (!newDate || !startTime.value || !endTime.value) return
    startTime.value = replaceLocalDate(startTime.value, newDate)
    endTime.value = replaceLocalDate(endTime.value, newDate)
  })

  const neighbors = computed(() =>
    startTime.value && endTime.value
      ? findNeighborsForWindow(startTime.value, endTime.value, allEntries.value)
      : { previous: null, next: null }
  )
  const previousEntry = computed(() => neighbors.value.previous)
  const nextEntry = computed(() => neighbors.value.next)
  const hasInvalidRange = computed(
    () => !startTime.value || !endTime.value || parseUtcMs(endTime.value) <= parseUtcMs(startTime.value)
  )
  const overlappingEntry = computed(() =>
    !startTime.value || !endTime.value || hasInvalidRange.value
      ? null
      : findOverlappingEntry(startTime.value, endTime.value, allEntries.value)
  )
  const canSave = computed(
    () => Boolean(activityId.value) && !hasInvalidRange.value && !overlappingEntry.value && !isSaving.value
  )

  const actions = createRangeActions({ startTime, endTime, gapStart, gapEnd, previousEntry, nextEntry })

  const save = async () => {
    if (!canSave.value || !activityId.value) return
    isSaving.value = true
    try {
      const ok = await submitCreate({ activityId: activityId.value, startTime: startTime.value, endTime: endTime.value, note: note.value, todoId: todoId.value, meetingId: meetingId.value, tagIds: selectedTags.value })
      if (ok) { dialogOpen.value = false; onCreated() }
    } finally { isSaving.value = false }
  }

  return {
    dialogOpen, activityId, todoId, meetingId, selectedTags, note, date, startTime, endTime,
    gapStart, gapEnd, previousEntry, nextEntry, hasInvalidRange, overlappingEntry, canSave, open, ...actions, save,
  }
}
