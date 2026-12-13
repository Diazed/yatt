import { computed, type Ref } from 'vue'
import moment from 'moment'
import type { TimelineEntryDto } from '../../api'
import type { UISegment } from './useSplitEntry'

const parseSegmentDateTime = (dateStr: string, timeStr: string) =>
  moment(`${dateStr}T${timeStr}`)

const getSegmentSpan = (segments: UISegment[], dateStr: string) => {
  const start = parseSegmentDateTime(dateStr, segments[0].start)
  const end = parseSegmentDateTime(
    dateStr,
    segments[segments.length - 1].end
  )
  if (end.isBefore(start)) end.add(1, 'days')
  return { start, end }
}

const findAdjacentBoundaries = (
  originalEntry: TimelineEntryDto | null,
  adjacentEntries: TimelineEntryDto[]
) => {
  if (!originalEntry) return { prev: null, next: null }

  const origStart = moment(`${originalEntry.start_time}Z`)
  let prev: TimelineEntryDto | null = null
  let next: TimelineEntryDto | null = null

  for (const e of adjacentEntries) {
    if (e.id === originalEntry.id) continue
    const eStart = moment(`${e.start_time}Z`)

    if (eStart.isBefore(origStart)) {
      if (!prev || eStart.isAfter(moment(`${prev.start_time}Z`))) {
        prev = e
      }
    } else if (
      eStart.isAfter(origStart) &&
      (!next || eStart.isBefore(moment(`${next.start_time}Z`)))
    ) {
      next = e
    }
  }

  return { prev, next }
}

export function useSplitEntryValidation(
  segments: Ref<UISegment[]>,
  originalEntry: Ref<TimelineEntryDto | null>,
  adjacentEntries: Ref<TimelineEntryDto[]>,
  originalDate: Ref<string>
) {
  const getGap = (idx: number) => {
    if (idx >= segments.value.length - 1) return 0
    const end = parseSegmentDateTime(originalDate.value, segments.value[idx].end)
    const nextStart = parseSegmentDateTime(
      originalDate.value,
      segments.value[idx + 1].start
    )
    const origSpansMidnight = Boolean(
      originalEntry.value?.end_time &&
      moment(`${originalEntry.value.start_time}Z`).format('YYYY-MM-DD') !==
      moment(`${originalEntry.value.end_time}Z`).format('YYYY-MM-DD')
    )
    if (origSpansMidnight && nextStart.isBefore(end)) nextStart.add(1, 'days')
    return nextStart.diff(end, 'seconds')
  }

  const hasOverlapError = computed(() => {
    for (let i = 0; i < segments.value.length - 1; i++) {
      if (getGap(i) < 0) return true
    }
    return segments.value.some((s) => s.durationSeconds < 0)
  })

  const hasExternalOverlapError = computed(() => {
    if (segments.value.length === 0) return false
    const bounds = findAdjacentBoundaries(
      originalEntry.value,
      adjacentEntries.value
    )
    const { start, end } = getSegmentSpan(segments.value, originalDate.value)

    if (
      bounds.prev?.end_time &&
      start.isBefore(moment(`${bounds.prev.end_time}Z`))
    ) {
      return true
    }
    return Boolean(
      bounds.next && end.isAfter(moment(`${bounds.next.start_time}Z`))
    )
  })

  const hasOutOFRangeWarning = computed(() => {
    if (!originalEntry.value || segments.value.length === 0) return false
    const origStart = moment(`${originalEntry.value.start_time}Z`)
    const origEnd = originalEntry.value.end_time
      ? moment(`${originalEntry.value.end_time}Z`)
      : moment()
    const { start, end } = getSegmentSpan(segments.value, originalDate.value)
    return start.isBefore(origStart) || end.isAfter(origEnd)
  })

  const isValid = computed(
    () =>
      segments.value.length > 0 &&
      segments.value.every((s) => Boolean(s.activity_id && s.start && s.end))
  )

  return {
    getGap,
    hasOverlapError,
    hasExternalOverlapError,
    hasOutOFRangeWarning,
    isValid,
  }
}
