import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type {
  TimeEntry,
  Pause,
  TimelineEntryDto,
  GapAction,
  SplitSegment,
} from './types'

export type {
  TimeEntry,
  Pause,
  TimelineEntryDto,
  GapAction,
  SplitSegment,
  DayAdjustment,
} from './types'

export const getActiveTimeEntry = (): TE.TaskEither<
  AppError,
  TimeEntry | null
> => invokeTask<TimeEntry | null>('get_active_time_entry')

export const getActiveTimelineEntry = (): TE.TaskEither<
  AppError,
  TimelineEntryDto | null
> => invokeTask<TimelineEntryDto | null>('get_active_timeline_entry')

export const startTimeEntry = (
  activityId: string,
  todoId?: string | null,
  meetingId?: string | null
): TE.TaskEither<AppError, TimeEntry> =>
  invokeTask<TimeEntry>('start_time_entry', {
    activityId,
    todoId: todoId ?? null,
    meetingId: meetingId ?? null,
  })

export const stopActiveTimeEntry = (): TE.TaskEither<AppError, TimeEntry> =>
  invokeTask<TimeEntry>('stop_active_time_entry')

export const getTimelineEntries = (
  limit: number
): TE.TaskEither<AppError, TimelineEntryDto[]> =>
  invokeTask<TimelineEntryDto[]>('get_timeline_entries', { limit })

export const getTodayTimeEntries = (): TE.TaskEither<
  AppError,
  TimelineEntryDto[]
> => invokeTask<TimelineEntryDto[]>('get_today_time_entries')

export const getTimeEntriesInRange = (
  start: string,
  end: string
): TE.TaskEither<AppError, TimelineEntryDto[]> =>
  invokeTask<TimelineEntryDto[]>('get_time_entries_in_range', { start, end })

export const updateTimeEntry = (payload: {
  id: string
  activityId: string | null
  startTime: string
  endTime: string | null
  note: string | null
  todoId?: string | null
}): TE.TaskEither<AppError, TimeEntry> =>
  invokeTask<TimeEntry>('update_time_entry', {
    id: payload.id,
    activityId: payload.activityId,
    startTime: payload.startTime,
    endTime: payload.endTime,
    note: payload.note,
    todoId: payload.todoId ?? null,
  })

export const updateTimeEntryNote = (
  id: string,
  note: string | null
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('update_time_entry_note', { id, note })

export const deleteTimeEntry = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_time_entry', { id })

export const createManualTimeEntry = (payload: {
  activityId: string
  startTime: string
  endTime?: string | null
  note?: string | null
  todoId?: string | null
  meetingId?: string | null
}): TE.TaskEither<AppError, TimeEntry> =>
  invokeTask<TimeEntry>('create_manual_time_entry', {
    activityId: payload.activityId,
    startTime: payload.startTime,
    endTime: payload.endTime ?? null,
    note: payload.note ?? null,
    todoId: payload.todoId ?? null,
    meetingId: payload.meetingId ?? null,
  })

export const addTimeEntryTag = (
  timeEntryId: string,
  tagId: string
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('add_time_entry_tag', { timeEntryId, tagId })

export const removeTimeEntryTag = (
  timeEntryId: string,
  tagId: string
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('remove_time_entry_tag', { timeEntryId, tagId })

export const startPause = (
  timeEntryId: string,
  countsAsWork?: boolean
): TE.TaskEither<AppError, Pause> =>
  invokeTask<Pause>('start_pause', { timeEntryId, countsAsWork })

export const stopPause = (id: string): TE.TaskEither<AppError, Pause> =>
  invokeTask<Pause>('stop_pause', { id })

export const updatePause = (
  id: string,
  startTime: string,
  endTime: string | null,
  countsAsWork?: boolean
): TE.TaskEither<AppError, Pause> =>
  invokeTask<Pause>('update_pause', { id, startTime, endTime, countsAsWork })

export const deletePause = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_pause', { id })

export const processContiguousEntries = (
  entryIds: string[],
  gapActions: GapAction[]
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('process_contiguous_entries', { entryIds, gapActions })

export const splitTimeEntry = (
  entryId: string,
  segments: SplitSegment[]
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('split_time_entry', { entryId, segments })

export const getOvertimeBalance = (): TE.TaskEither<AppError, number> =>
  invokeTask<number>('get_overtime_balance')

export {
  getDayAdjustmentsInRange,
  upsertDayAdjustment,
  upsertDayAdjustmentsRange,
  deleteDayAdjustment,
} from './dayAdjustments'
