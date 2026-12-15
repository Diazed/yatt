import moment from 'moment'
import type { TimelineEntryDto, SplitSegment } from '../../api'
import type { UIPause, UISegment } from './useSplitEntry'

const TIME_FORMAT = 'HH:mm:ss'
const UTC_ISO_FORMAT = 'YYYY-MM-DDTHH:mm:ss'

const createSegment = (params: {
  id: string
  entry: TimelineEntryDto
  start: string
  end: string
  durationSeconds: number
}): UISegment => ({
  id: params.id,
  activity_id: params.entry.activity_id,
  todo_id: params.entry.todo_id,
  meeting_id: params.entry.meeting_id ?? null,
  tag_ids: params.entry.tags.map((t) => t.id),
  start: params.start,
  end: params.end,
  durationSeconds: params.durationSeconds,
  pauses: [],
  showDetails: false,
})

const mapPauseToUI = (p: TimelineEntryDto['pauses'][number]): UIPause => ({
  id: p.id,
  start: moment(`${p.start_time}Z`).format(TIME_FORMAT),
  end: p.end_time ? moment(`${p.end_time}Z`).format(TIME_FORMAT) : '',
  counts_as_work: Boolean(p.counts_as_work),
  deleted: false,
})

export const buildInitialSplitState = (
  entry: TimelineEntryDto,
  generateId: () => string
): { originalDate: string; segments: UISegment[] } => {
  const origStart = moment(`${entry.start_time}Z`)
  const origEnd = entry.end_time ? moment(`${entry.end_time}Z`) : moment()
  const totalSeconds = Math.max(0, origEnd.diff(origStart, 'seconds'))
  const firstHalf = Math.floor(totalSeconds / 2)
  const halfPoint = origStart.clone().add(firstHalf, 'seconds')

  const seg1 = createSegment({
    id: generateId(),
    entry,
    start: origStart.format(TIME_FORMAT),
    end: halfPoint.format(TIME_FORMAT),
    durationSeconds: firstHalf,
  })
  const seg2 = createSegment({
    id: generateId(),
    entry,
    start: halfPoint.format(TIME_FORMAT),
    end: origEnd.format(TIME_FORMAT),
    durationSeconds: totalSeconds - firstHalf,
  })

  for (const p of entry.pauses) {
    const target = moment(`${p.start_time}Z`).isBefore(halfPoint) ? seg1 : seg2
    target.pauses.push(mapPauseToUI(p))
  }

  return {
    originalDate: origStart.format('YYYY-MM-DD'),
    segments: [seg1, seg2],
  }
}

const mapPauseToPayload = (
  pause: UIPause,
  parseSegmentTime: (t: string) => moment.Moment,
  segStart: moment.Moment,
  segStartDayOffset: number
) => {
  const pStart = parseSegmentTime(pause.start).add(segStartDayOffset, 'days')
  let pStartDayOffset = segStartDayOffset
  if (pStart.isBefore(segStart)) {
    pStart.add(1, 'days')
    pStartDayOffset += 1
  }
  let pEnd: moment.Moment | null = null
  if (pause.end) {
    pEnd = parseSegmentTime(pause.end).add(pStartDayOffset, 'days')
    if (pEnd.isBefore(pStart)) pEnd.add(1, 'days')
  }
  return {
    start_time: pStart.utc().format(UTC_ISO_FORMAT),
    end_time: pEnd ? pEnd.utc().format(UTC_ISO_FORMAT) : null,
    counts_as_work: Boolean(pause.counts_as_work),
  }
}

export const buildSplitPayload = (
  segments: UISegment[],
  parseSegmentTime: (t: string) => moment.Moment,
  origSpansMidnight = false
): SplitSegment[] => {
  let dayOffset = 0
  let prevEnd: moment.Moment | null = null

  return segments
    .filter((s): s is UISegment & { activity_id: string } =>
      Boolean(s.activity_id)
    )
    .map((s) => {
      const start = parseSegmentTime(s.start).add(dayOffset, 'days')
      if (origSpansMidnight && prevEnd && start.isBefore(prevEnd)) {
        dayOffset += 1
        start.add(1, 'days')
      }
      const segStartDayOffset = dayOffset
      const end = parseSegmentTime(s.end).add(dayOffset, 'days')
      if (end.isBefore(start)) {
        dayOffset += 1
        end.add(1, 'days')
      }
      prevEnd = end

      return {
        activity_id: s.activity_id,
        todo_id: s.todo_id,
        meeting_id: s.meeting_id,
        start_time: start.utc().format(UTC_ISO_FORMAT),
        end_time: end.utc().format(UTC_ISO_FORMAT),
        tag_ids: s.tag_ids,
        pauses: s.pauses
          .filter((p) => !p.deleted && p.start)
          .map((p) =>
            mapPauseToPayload(p, parseSegmentTime, start, segStartDayOffset)
          ),
      }
    })
}
