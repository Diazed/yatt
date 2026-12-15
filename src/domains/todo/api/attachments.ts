import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'
import type { TodoAttachmentDto } from './types'

export const saveTodoAttachment = (
  todoId: string,
  fileName: string,
  mimeType: string,
  dataBase64: string
): TE.TaskEither<AppError, TodoAttachmentDto> =>
  invokeTask<TodoAttachmentDto>('save_todo_attachment', {
    todoId,
    fileName,
    mimeType,
    dataBase64,
  })

export const getTodoAttachments = (
  todoId: string
): TE.TaskEither<AppError, TodoAttachmentDto[]> =>
  invokeTask<TodoAttachmentDto[]>('get_todo_attachments', { todoId })

export const getTodoAttachmentData = (
  attachmentId: string
): TE.TaskEither<AppError, string> =>
  invokeTask<string>('get_todo_attachment_data', { attachmentId })

export const deleteTodoAttachment = (
  attachmentId: string
): TE.TaskEither<AppError, void> =>
  invokeTask<void>('delete_todo_attachment', { attachmentId })
