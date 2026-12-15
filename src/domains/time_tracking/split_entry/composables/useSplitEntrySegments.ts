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
): UISegment => ({
  id: generateSegmentId(),
  activity_id: originalEntry?.activity_id || null,
  todo_id: originalEntry?.todo_id ?? null,
  meeting_id: originalEntry?.meeting_id ?? null,
  tag_ids: originalEntry?.tags.map((t) => t.id) || [],
  start: endOfCurrent,
  end: formatSegmentDateTime(dateStr, endOfCurrent).clone().add(30, 'minutes').format(TIME_FORMAT),
  durationSeconds: 30 * 60,
  pauses: [],
  showDetails: false,
})

const shiftPauses = (
  seg: UISegment,
  deltaSeconds: number,
  parseSegmentTime: (t: string) => moment.Moment
) => {
  if (deltaSeconds === 0) return
  for (const p of seg.pauses) {
    if (p.start) p.start = parseSegmentTime(p.start).add(deltaSeconds, 'seconds').format(TIME_FORMAT)
    if (p.end) p.end = parseSegmentTime(p.end).add(deltaSeconds, 'seconds').format(TIME_FORMAT)
  }
}

const swapTwoSegments = (a: UISegment | undefined, b: UISegment | undefined) => {
  if (!a || !b) return
  const [act, todo, meet, tags] = [a.activity_id, a.todo_id, a.meeting_id, [...a.tag_ids]]
  a.activity_id = b.activity_id
  a.todo_id = b.todo_id
  a.meeting_id = b.meeting_id
  a.tag_ids = [...b.tag_ids]
  b.activity_id = act
  b.todo_id = todo
  b.meeting_id = meet
  b.tag_ids = tags
}

const recalcSeg = (s: UISegment, parseSegmentTime: (t: string) => moment.Moment) => {
  if (!s.start || !s.end) return
  const start = parseSegmentTime(s.start)
  const end = parseSegmentTime(s.end)
  if (end.isBefore(start)) end.add(1, 'days')
  s.durationSeconds = end.diff(start, 'seconds')
}

export function useSplitEntrySegments(
  segments: Ref<UISegment[]>,
  originalEntry: Ref<TimelineEntryDto | null>,
  originalDate: Ref<string>
) {
  const parseSegmentTime = (timeStr: string) => formatSegmentDateTime(originalDate.value, timeStr)

  const recalculateDuration = (idx: number) => recalcSeg(segments.value[idx], parseSegmentTime)

  const updateDuration = (idx: number) => {
    const s = segments.value[idx]
    if (!s.start || s.durationSeconds < 0) return
    s.end = parseSegmentTime(s.start).add(s.durationSeconds, 'seconds').format(TIME_FORMAT)
  }

  const snapStart = (idx: number) => {
    if (idx === 0 && originalEntry.value) {
      segments.value[idx].start = moment(`${originalEntry.value.start_time}Z`).format(TIME_FORMAT)
    } else if (idx > 0) {
      segments.value[idx].start = segments.value[idx - 1].end
    }
    recalculateDuration(idx)
  }

  const snapEnd = (idx: number) => {
    if (idx === segments.value.length - 1 && originalEntry.value?.end_time) {
      segments.value[idx].end = moment(`${originalEntry.value.end_time}Z`).format(TIME_FORMAT)
    } else if (idx < segments.value.length - 1) {
      segments.value[idx].end = segments.value[idx + 1].start
    }
    recalculateDuration(idx)
  }

  const insertSegmentAfter = (idx: number) => {
    segments.value.splice(idx + 1, 0, createFollowingSegment(segments.value[idx].end, originalDate.value, originalEntry.value))
  }

  const removeSegment = (idx: number) => { segments.value.splice(idx, 1) }

  const addPause = (idx: number) => {
    segments.value[idx].pauses.push({
      id: generateSegmentId(),
      start: segments.value[idx].start,
      end: segments.value[idx].end,
      counts_as_work: false,
      deleted: false,
    })
  }

  const moveSplitDivider = (idx: number, newTimeStr: string) => {
    if (idx < 0 || idx >= segments.value.length - 1) return
    segments.value[idx].end = newTimeStr
    segments.value[idx + 1].start = newTimeStr
    recalculateDuration(idx)
    recalculateDuration(idx + 1)
  }

  const shiftSegment = (idx: number, newStart: string, newEnd: string, deltaSeconds: number) => {
    const seg = segments.value[idx]
    if (!seg) return
    seg.start = newStart
    seg.end = newEnd
    shiftPauses(seg, deltaSeconds, parseSegmentTime)
    recalculateDuration(idx)
  }

  const swapSegmentContent = (fromIdx: number, toIdx: number) => {
    if (fromIdx !== toIdx) swapTwoSegments(segments.value[fromIdx], segments.value[toIdx])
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
    moveSplitDivider,
    shiftSegment,
    swapSegmentContent,
  }
}
