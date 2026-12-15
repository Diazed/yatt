import type { MockHandler, MockState } from './types'
import type { MockTodoAttachment } from './typesIntegrations'
import { asStr, genId, toUtcNoZ } from './helpers'

export const createTodoAttachmentHandlers = (state: MockState): Record<string, MockHandler> => ({
  save_todo_attachment: (args) => {
    const dataBase64 = asStr(args.dataBase64)
    const id = genId('att')
    const attachment: MockTodoAttachment = {
      id,
      todo_id: asStr(args.todoId),
      file_name: asStr(args.fileName),
      mime_type: asStr(args.mimeType),
      size_bytes: Math.floor((dataBase64.length * 3) / 4),
      created_at: toUtcNoZ(new Date()),
    }
    state.todoAttachments.push(attachment)
    state.todoAttachmentData[id] = dataBase64
    return attachment
  },
  get_todo_attachments: (args) =>
    state.todoAttachments.filter((a) => a.todo_id === asStr(args.todoId)),
  get_todo_attachment_data: (args) =>
    state.todoAttachmentData[asStr(args.attachmentId)] ?? '',
  delete_todo_attachment: (args) => {
    const id = asStr(args.attachmentId)
    state.todoAttachments = state.todoAttachments.filter((a) => a.id !== id)
    delete state.todoAttachmentData[id]
  },
})
