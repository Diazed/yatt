import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { Pause } from './types'

export const startPause = (
  timeEntryId: string,
  countsAsWork?: boolean
): TE.TaskEither<AppError, Pause> =>
  invokeTask<Pause>('start_pause', { timeEntryId, countsAsWork })

export const stopPause = (id: string): TE.TaskEither<AppError, Pause> =>
  invokeTask<Pause>('stop_pause', { id })

export const createPause = (payload: {
  timeEntryId: string
  startTime: string
  endTime?: string | null
  countsAsWork?: boolean
}): TE.TaskEither<AppError, Pause> =>
  invokeTask<Pause>('create_pause', {
    timeEntryId: payload.timeEntryId,
    startTime: payload.startTime,
    endTime: payload.endTime ?? null,
    countsAsWork: payload.countsAsWork ?? false,
  })

export const updatePause = (
  id: string,
  startTime: string,
  endTime: string | null,
  countsAsWork?: boolean
): TE.TaskEither<AppError, Pause> =>
  invokeTask<Pause>('update_pause', { id, startTime, endTime, countsAsWork })

export const deletePause = (id: string): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_pause', { id })
