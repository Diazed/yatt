import type { Ref } from 'vue'
import moment from 'moment'
import type { TimelineEntryDto } from '../../api'
import type { UISegment } from './useSplitEntry'

const TIME_FORMAT = 'HH:mm:ss'

const generateSegmentId = () => Math.random().toString(36).substring(2, 9)

const formatSegmentDateTime = (dateStr: string, timeStr: string) =>
  moment(`${dateStr}T${timeStr}`)

const createFollowingSegment = (
  endOfCurrent: string,
  dateStr: string,
  originalEntry: TimelineEntryDto | null
): UISegment => {
  const endMoment = formatSegmentDateTime(dateStr, endOfCurrent)
    .clone()
    .add(30, 'minutes')
  return {
    id: generateSegmentId(),
    activity_id: originalEntry?.activity_id || null,
    todo_id: originalEntry?.todo_id ?? null,
    tag_ids: originalEntry?.tags.map((t) => t.id) || [],
    start: endOfCurrent,
    end: endMoment.format(TIME_FORMAT),
    durationSeconds: 30 * 60,
    pauses: [],
    showDetails: false,
  }
}

export function useSplitEntrySegments(
  segments: Ref<UISegment[]>,
  originalEntry: Ref<TimelineEntryDto | null>,
  originalDate: Ref<string>
) {
  const parseSegmentTime = (timeStr: string) =>
    formatSegmentDateTime(originalDate.value, timeStr)

  const recalculateDuration = (idx: number) => {
    const s = segments.value[idx]
    if (!s.start || !s.end) return
    const start = parseSegmentTime(s.start)
    const end = parseSegmentTime(s.end)
    if (end.isBefore(start)) end.add(1, 'days')
    s.durationSeconds = end.diff(start, 'seconds')
  }

  const updateDuration = (idx: number) => {
    const s = segments.value[idx]
    if (!s.start || s.durationSeconds < 0) return
    s.end = parseSegmentTime(s.start)
      .add(s.durationSeconds, 'seconds')
      .format(TIME_FORMAT)
  }

  const snapStart = (idx: number) => {
    if (idx === 0 && originalEntry.value) {
      segments.value[idx].start = moment(
        `${originalEntry.value.start_time}Z`
      ).format(TIME_FORMAT)
    } else if (idx > 0) {
      segments.value[idx].start = segments.value[idx - 1].end
    }
    recalculateDuration(idx)
  }

  const snapEnd = (idx: number) => {
    if (idx === segments.value.length - 1 && originalEntry.value?.end_time) {
      segments.value[idx].end = moment(
        `${originalEntry.value.end_time}Z`
      ).format(TIME_FORMAT)
    } else if (idx < segments.value.length - 1) {
      segments.value[idx].end = segments.value[idx + 1].start
    }
    recalculateDuration(idx)
  }

  const insertSegmentAfter = (idx: number) => {
    const nextSeg = createFollowingSegment(
      segments.value[idx].end,
      originalDate.value,
      originalEntry.value
    )
    segments.value.splice(idx + 1, 0, nextSeg)
  }

  const removeSegment = (idx: number) => {
    segments.value.splice(idx, 1)
  }

  const addPause = (idx: number) => {
    segments.value[idx].pauses.push({
      id: generateSegmentId(),
      start: segments.value[idx].start,
      end: segments.value[idx].end,
      counts_as_work: false,
      deleted: false,
    })
  }

  return {
    generateId: generateSegmentId,
    parseSegmentTime,
    updateSegmentStart: recalculateDuration,
    updateSegmentEnd: recalculateDuration,
    updateDuration,
    snapStart,
    snapEnd,
    insertSegmentAfter,
    removeSegment,
    addPause,
  }
}
