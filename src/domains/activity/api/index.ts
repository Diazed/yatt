import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { Tag } from '../../tag/api'

export interface ActivityCustomField {
  id: string
  activity_id: string
  field_name: string
  field_value: string
}

export interface Activity {
  id: string
  project_id: string
  name: string
  color: string | null
  icon: string | null
  custom_fields: ActivityCustomField[]
  default_tags: Tag[]
}

export const getActivities = (
  projectId: string
): TE.TaskEither<AppError, Activity[]> => {
  return invokeTask<Activity[]>('get_activities', { projectId })
}

export const getAllActivities = (): TE.TaskEither<AppError, Activity[]> => {
  return invokeTask<Activity[]>('get_all_activities', {})
}

export const getRecentlyUsedActivities = (
  limit: number
): TE.TaskEither<AppError, Activity[]> => {
  return invokeTask<Activity[]>('get_recently_used_activities', { limit })
}

export const createActivity = (payload: {
  projectId: string
  name: string
  color: string | null
  icon: string | null
  defaultTags?: string[]
}): TE.TaskEither<AppError, Activity> => {
  return invokeTask<Activity>('create_activity', {
    ...payload,
    defaultTags: payload.defaultTags ?? [],
  })
}

export const updateActivity = (payload: {
  id: string
  projectId: string
  name: string
  color: string | null
  icon: string | null
  defaultTags?: string[]
}): TE.TaskEither<AppError, Activity> => {
  return invokeTask<Activity>('update_activity', {
    ...payload,
    defaultTags: payload.defaultTags ?? [],
  })
}

export const deleteActivity = (id: string): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('delete_activity', { id })
}

export const addActivityCustomField = (
  activityId: string,
  fieldName: string,
  fieldValue: string
): TE.TaskEither<AppError, ActivityCustomField> => {
  return invokeTask<ActivityCustomField>('add_activity_custom_field', {
    activityId,
    fieldName,
    fieldValue,
  })
}

export const updateActivityCustomField = (
  id: string,
  fieldName: string,
  fieldValue: string
): TE.TaskEither<AppError, ActivityCustomField> => {
  return invokeTask<ActivityCustomField>('update_activity_custom_field', {
    id,
    fieldName,
    fieldValue,
  })
}

export const removeActivityCustomField = (
  id: string
): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('remove_activity_custom_field', { id })
}

export const getAllCustomFieldNames = (): TE.TaskEither<AppError, string[]> => {
  return invokeTask<string[]>('get_all_custom_field_names')
}
