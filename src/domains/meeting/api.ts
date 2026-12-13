import { invokeTask, type AppError } from '../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { Tag } from '../tag/api'

export interface Meeting {
  id: string
  name: string
  days_of_week: string // e.g. "1,2,3,4,5"
  start_time: string
  estimated_duration: number | null
  auto_stop: boolean
  activity_id: string | null
  default_tags: Tag[]
}

export const getMeetings = (): TE.TaskEither<AppError, Meeting[]> => {
  return invokeTask<Meeting[]>('get_meetings', {})
}

export const createMeeting = (payload: {
  name: string
  daysOfWeek: string
  startTime: string
  estimatedDuration: number | null
  autoStop: boolean
  activityId: string | null
  tags: string[]
}): TE.TaskEither<AppError, Meeting> => {
  return invokeTask<Meeting>('create_meeting', payload)
}

export const updateMeeting = (payload: {
  id: string
  name: string
  daysOfWeek: string
  startTime: string
  estimatedDuration: number | null
  autoStop: boolean
  activityId: string | null
  tags: string[]
}): TE.TaskEither<AppError, Meeting> => {
  return invokeTask<Meeting>('update_meeting', payload)
}

export const deleteMeeting = (id: string): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('delete_meeting', { id })
}
