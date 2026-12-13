import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { DayAdjustment } from './types'

export const getDayAdjustmentsInRange = (
  startDate: string,
  endDate: string
): TE.TaskEither<AppError, DayAdjustment[]> =>
  invokeTask<DayAdjustment[]>('get_day_adjustments_in_range', {
    startDate,
    endDate,
  })

export const upsertDayAdjustment = (payload: {
  date: string
  targetMinutes: number
  note?: string | null
}): TE.TaskEither<AppError, DayAdjustment> =>
  invokeTask<DayAdjustment>('upsert_day_adjustment', {
    date: payload.date,
    targetMinutes: payload.targetMinutes,
    note: payload.note ?? null,
  })

export const upsertDayAdjustmentsRange = (payload: {
  startDate: string
  endDate: string
  targetMinutes: number
  note?: string | null
  skipZeroTargetDays?: boolean
}): TE.TaskEither<AppError, DayAdjustment[]> =>
  invokeTask<DayAdjustment[]>('upsert_day_adjustments_range', {
    startDate: payload.startDate,
    endDate: payload.endDate,
    targetMinutes: payload.targetMinutes,
    note: payload.note ?? null,
    skipZeroTargetDays: payload.skipZeroTargetDays ?? true,
  })

export const deleteDayAdjustment = (
  date: string
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_day_adjustment', { date })
