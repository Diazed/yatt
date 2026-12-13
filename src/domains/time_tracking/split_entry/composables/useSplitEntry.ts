import { ref } from 'vue'
import moment from 'moment'
import * as E from 'fp-ts/Either'
import { splitTimeEntry, type TimelineEntryDto } from '../../api'
import { useSplitEntryValidation } from './useSplitEntryValidation'
import { useSplitEntrySegments } from './useSplitEntrySegments'
import { buildInitialSplitState, buildSplitPayload } from './splitEntryHelpers'

export interface UIPause {
  id: string
  start: string
  end: string
  counts_as_work: boolean
  deleted: boolean
}

export interface UISegment {
  id: string
  activity_id: string | null
  todo_id: string | null
  tag_ids: string[]
  start: string
  end: string
  durationSeconds: number
  pauses: UIPause[]
  showDetails: boolean
}

export function useSplitEntry(emit: (event: 'updated') => void) {
  const show = ref(false)
  const loading = ref(false)
  const originalEntry = ref<TimelineEntryDto | null>(null)
  const adjacentEntries = ref<TimelineEntryDto[]>([])
  const originalDate = ref('')
  const segments = ref<UISegment[]>([])

  const validation = useSplitEntryValidation(
    segments,
    originalEntry,
    adjacentEntries,
    originalDate
  )

  const segmentsLogic = useSplitEntrySegments(
    segments,
    originalEntry,
    originalDate
  )

  const open = (entry: TimelineEntryDto, allEntries: TimelineEntryDto[]) => {
    originalEntry.value = entry
    adjacentEntries.value = allEntries
    const initial = buildInitialSplitState(entry, segmentsLogic.generateId)
    originalDate.value = initial.originalDate
    segments.value = initial.segments
    show.value = true
  }

  const close = () => {
    show.value = false
  }

  const save = async () => {
    if (!originalEntry.value) return
    loading.value = true

    const origSpansMidnight = Boolean(
      originalEntry.value.end_time &&
      moment(`${originalEntry.value.start_time}Z`).format('YYYY-MM-DD') !==
        moment(`${originalEntry.value.end_time}Z`).format('YYYY-MM-DD')
    )

    const payload = buildSplitPayload(
      segments.value,
      originalEntry.value.activity_id,
      segmentsLogic.parseSegmentTime,
      origSpansMidnight
    )

    const res = await splitTimeEntry(originalEntry.value.id, payload)()
    if (E.isRight(res)) {
      window.dispatchEvent(new Event('timer-updated'))
      emit('updated')
      show.value = false
    }

    loading.value = false
  }

  return {
    show,
    loading,
    originalEntry,
    segments,
    open,
    close,
    save,
    ...segmentsLogic,
    ...validation,
  }
}
