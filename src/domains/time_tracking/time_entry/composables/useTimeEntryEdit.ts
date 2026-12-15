import { computed, ref, watch, type Ref } from 'vue'
import { cloneDeep } from 'lodash'
import { useSettings } from '../../../setting/composables/useSettings'
import {
  getAdjacentTimeEntries,
  updateTimeEntry,
  type TimelineEntryDto,
} from '../../api'
import { parseUtcMs } from '../../composables/timeDurationHelpers'
import {
  findAdjacentEntries,
  findOverlappingEntry,
} from './timeEntryContextHelpers'
import { shiftPausesByDelta, type DragMode } from './timeDragMath'
import { buildNewPause, syncPauses, syncTags } from './timeEntryEditSync'

const createEditActions = (ctx: {
  editedEntry: Ref<TimelineEntryDto | null>
  previousEntry: Ref<TimelineEntryDto | null>
  nextEntry: Ref<TimelineEntryDto | null>
  deletedPauseIds: Ref<string[]>
  newPauseIds: Ref<Set<string>>
}) => ({
  handleDragRange: (p: { startTime: string; endTime: string | null; deltaMs: number; mode: DragMode }) => {
    const e = ctx.editedEntry.value
    if (!e) return
    const stepDeltaMs = parseUtcMs(p.startTime) - parseUtcMs(e.start_time)
    e.start_time = p.startTime
    if (e.end_time !== null) e.end_time = p.endTime
    if (p.mode === 'move' && stepDeltaMs !== 0) e.pauses = shiftPausesByDelta(e.pauses, stepDeltaMs)
  },
  snapToPrevious: () => {
    if (ctx.editedEntry.value && ctx.previousEntry.value?.end_time) ctx.editedEntry.value.start_time = ctx.previousEntry.value.end_time
  },
  snapToNext: () => {
    if (ctx.editedEntry.value && ctx.nextEntry.value && ctx.editedEntry.value.end_time !== null) {
      ctx.editedEntry.value.end_time = ctx.nextEntry.value.start_time
    }
  },
  addPause: () => {
    if (!ctx.editedEntry.value) return
    const p = buildNewPause(ctx.editedEntry.value)
    ctx.newPauseIds.value.add(p.id)
    ctx.editedEntry.value.pauses.push(p)
  },
  removePause: (index: number) => {
    if (!ctx.editedEntry.value) return
    const removed = ctx.editedEntry.value.pauses.splice(index, 1)[0]
    if (removed && !ctx.newPauseIds.value.has(removed.id)) ctx.deletedPauseIds.value.push(removed.id)
  },
})

export const useTimeEntryEdit = (params: {
  entry: () => TimelineEntryDto
  allEntries: () => TimelineEntryDto[]
  dialogOpen: Ref<boolean>
  onUpdated: () => void
}) => {
  const editedEntry = ref<TimelineEntryDto | null>(null)
  const selectedTags = ref<string[]>([])
  const deletedPauseIds = ref<string[]>([])
  const newPauseIds = ref<Set<string>>(new Set())
  const previousEntry = ref<TimelineEntryDto | null>(null)
  const nextEntry = ref<TimelineEntryDto | null>(null)
  const isSaving = ref(false)

  const { settings } = useSettings()
  const initFromEntry = async () => {
    const src = params.entry()
    const cloned = cloneDeep(src)
    const asc = settings.value?.timeline_sort_order === 'asc'
    cloned.pauses = cloned.pauses
      .map((p) => ({ ...p, counts_as_work: Boolean(p.counts_as_work) }))
      .sort((a, b) => (asc ? a.start_time.localeCompare(b.start_time) : b.start_time.localeCompare(a.start_time)))
    editedEntry.value = cloned
    selectedTags.value = src.tags.map((t) => t.id)
    deletedPauseIds.value = []; newPauseIds.value = new Set()
    const localAdj = findAdjacentEntries(src.id, src.start_time, params.allEntries())
    previousEntry.value = localAdj.previous; nextEntry.value = localAdj.next
    const res = await getAdjacentTimeEntries(src.id)()
    if (res._tag === 'Right') { previousEntry.value = res.right.previous; nextEntry.value = res.right.next }
  }

  watch(params.dialogOpen, (open) => { if (open) void initFromEntry() })

  const hasInvalidRange = computed(() => {
    const e = editedEntry.value
    return Boolean(e && e.end_time && parseUtcMs(e.end_time) <= parseUtcMs(e.start_time))
  })
  const overlappingEntry = computed(() => {
    const e = editedEntry.value
    return e && e.end_time ? findOverlappingEntry(e.start_time, e.end_time, params.allEntries(), e.id) : null
  })
  const canSave = computed(
    () => Boolean(editedEntry.value?.activity_id) && !hasInvalidRange.value && !overlappingEntry.value && !isSaving.value
  )

  const actions = createEditActions({ editedEntry, previousEntry, nextEntry, deletedPauseIds, newPauseIds })

  const save = async () => {
    const e = editedEntry.value
    if (!e || !canSave.value) return
    isSaving.value = true
    try {
      await updateTimeEntry({ id: e.id, activityId: e.activity_id, startTime: e.start_time, endTime: e.end_time, note: e.note, todoId: e.todo_id ?? null, meetingId: e.meeting_id ?? null, updateLinks: true })()
      await syncPauses(e.id, e.pauses, deletedPauseIds.value, newPauseIds.value)
      await syncTags(e.id, selectedTags.value, params.entry().tags.map((t) => t.id))
      for (const evt of ['timer-updated', 'todos-updated', 'timeline-updated']) window.dispatchEvent(new CustomEvent(evt))
      params.dialogOpen.value = false
      params.onUpdated()
    } finally { isSaving.value = false }
  }

  return {
    editedEntry, selectedTags, previousEntry, nextEntry, hasInvalidRange, overlappingEntry,
    canSave, isSaving, ...actions, save,
  }
}
