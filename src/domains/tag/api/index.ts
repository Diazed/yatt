import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'

export interface Tag {
  id: string
  name: string
  color: string | null
}

export const getTags = (): TE.TaskEither<AppError, Tag[]> => {
  return invokeTask<Tag[]>('get_tags')
}

export const createTag = (name: string, color: string | null): TE.TaskEither<AppError, Tag> => {
  return invokeTask<Tag>('create_tag', { name, color })
}

export const updateTag = (id: string, name: string, color: string | null): TE.TaskEither<AppError, Tag> => {
  return invokeTask<Tag>('update_tag', { id, name, color })
}

export const deleteTag = (id: string): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('delete_tag', { id })
}
