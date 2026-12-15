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

const isOrigSpanningMidnight = (entry: TimelineEntryDto | null): boolean =>
  Boolean(
    entry?.end_time &&
      moment(`${entry.start_time}Z`).format('YYYY-MM-DD') !==
        moment(`${entry.end_time}Z`).format('YYYY-MM-DD')
  )

const resolveSegmentIntervals = (
  segments: UISegment[],
  dateStr: string,
  origSpansMidnight: boolean
): Array<{ start: moment.Moment; end: moment.Moment }> => {
  let dayOffset = 0
  let prevEnd: moment.Moment | null = null

  return segments.map((s) => {
    const start = parseSegmentDateTime(dateStr, s.start).add(dayOffset, 'days')
    if (origSpansMidnight && prevEnd && start.isBefore(prevEnd)) {
      dayOffset += 1
      start.add(1, 'days')
    }
    const end = parseSegmentDateTime(dateStr, s.end).add(dayOffset, 'days')
    if (end.isBefore(start)) {
      dayOffset += 1
      end.add(1, 'days')
    }
    prevEnd = end
    return { start, end }
  })
}

const entryOverlapsIntervals = (
  entry: TimelineEntryDto,
  intervals: Array<{ start: moment.Moment; end: moment.Moment }>
): boolean => {
  const eStart = moment(`${entry.start_time}Z`)
  const eEnd = entry.end_time ? moment(`${entry.end_time}Z`) : moment()
  return intervals.some(
    (seg) => seg.start.isBefore(eEnd, 'second') && seg.end.isAfter(eStart, 'second')
  )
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
    const origSpansMidnight = isOrigSpanningMidnight(originalEntry.value)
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
    const intervals = resolveSegmentIntervals(
      segments.value,
      originalDate.value,
      isOrigSpanningMidnight(originalEntry.value)
    )
    const origId = originalEntry.value?.id
    return adjacentEntries.value.some(
      (e) => e.id !== origId && entryOverlapsIntervals(e, intervals)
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
