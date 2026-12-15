import { ref, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  deleteTodoAttachment,
  getTodoAttachmentData,
  getTodoAttachments,
  saveTodoAttachment,
  type TodoAttachmentDto,
} from '../../api'
import { formatAppError } from '../../board/composables/todoHelpers'

const ATTACHMENT_PREFIX = 'yatt-attachment://'
const PENDING_PREFIX = 'pending-'

interface PendingAttachment {
  tempId: string
  fileName: string
  mimeType: string
  base64: string
  dataUrl: string
}

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'))
    reader.readAsDataURL(file)
  })

const extractBase64 = (dataUrl: string): string => {
  const commaIdx = dataUrl.indexOf(',')
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl
}

const createPendingDto = (tempId: string, file: File, mimeType: string): TodoAttachmentDto => ({
  id: tempId,
  todo_id: '',
  file_name: file.name,
  mime_type: mimeType,
  size_bytes: file.size,
  created_at: new Date().toISOString(),
})

const flushPendingList = async (
  newTodoId: string,
  currentDescription: string,
  pendingList: PendingAttachment[],
  dataUrlCache: Ref<Record<string, string>>
): Promise<string> => {
  let updatedDesc = currentDescription
  for (const pending of pendingList) {
    const res = await saveTodoAttachment(newTodoId, pending.fileName, pending.mimeType, pending.base64)()
    if (E.isRight(res)) {
      updatedDesc = updatedDesc.split(`${ATTACHMENT_PREFIX}${pending.tempId}`).join(`${ATTACHMENT_PREFIX}${res.right.id}`)
      dataUrlCache.value = { ...dataUrlCache.value, [res.right.id]: pending.dataUrl }
    }
  }
  return updatedDesc
}

export function useTodoAttachments(options: { getTodoId: () => string | null; setError: (msg: string) => void }) {
  const attachments = ref<TodoAttachmentDto[]>([])
  const pendingAttachments = ref<PendingAttachment[]>([])
  const dataUrlCache = ref<Record<string, string>>({})
  const uploading = ref(false)

  const resetAttachments = () => {
    attachments.value = []
    pendingAttachments.value = []
    dataUrlCache.value = {}
  }

  const loadAttachments = async (todoId: string) => {
    resetAttachments()
    const res = await getTodoAttachments(todoId)()
    if (E.isLeft(res)) return options.setError(formatAppError(res.left))
    attachments.value = res.right
    await Promise.all(res.right.map(async (att) => {
      if (dataUrlCache.value[att.id]) return
      const dataRes = await getTodoAttachmentData(att.id)()
      if (E.isRight(dataRes)) dataUrlCache.value = { ...dataUrlCache.value, [att.id]: dataRes.right }
    }))
  }

  const uploadImageFile = async (file: File): Promise<{ url: string; alt: string } | null> => {
    uploading.value = true
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const base64 = extractBase64(dataUrl)
      const mimeType = file.type || 'image/png'
      const todoId = options.getTodoId()
      if (todoId) {
        const res = await saveTodoAttachment(todoId, file.name, mimeType, base64)()
        if (E.isLeft(res)) { options.setError(formatAppError(res.left)); return null }
        attachments.value = [...attachments.value, res.right]
        dataUrlCache.value = { ...dataUrlCache.value, [res.right.id]: dataUrl }
        return { url: `${ATTACHMENT_PREFIX}${res.right.id}`, alt: res.right.file_name }
      }
      const tempId = `${PENDING_PREFIX}${crypto.randomUUID()}`
      pendingAttachments.value = [...pendingAttachments.value, { tempId, fileName: file.name, mimeType, base64, dataUrl }]
      attachments.value = [...attachments.value, createPendingDto(tempId, file, mimeType)]
      dataUrlCache.value = { ...dataUrlCache.value, [tempId]: dataUrl }
      return { url: `${ATTACHMENT_PREFIX}${tempId}`, alt: file.name }
    } catch (err) {
      options.setError(err instanceof Error ? err.message : 'Bild-Upload fehlgeschlagen.')
      return null
    } finally {
      uploading.value = false
    }
  }

  const flushPendingAttachments = async (newTodoId: string, currentDescription: string): Promise<string> => {
    if (pendingAttachments.value.length === 0) return currentDescription
    const updatedDesc = await flushPendingList(newTodoId, currentDescription, pendingAttachments.value, dataUrlCache)
    pendingAttachments.value = []
    return updatedDesc
  }

  const removeAttachment = async (id: string) => {
    if (id.startsWith(PENDING_PREFIX)) {
      pendingAttachments.value = pendingAttachments.value.filter((p) => p.tempId !== id)
      attachments.value = attachments.value.filter((a) => a.id !== id)
      return
    }
    const res = await deleteTodoAttachment(id)()
    if (E.isLeft(res)) return options.setError(formatAppError(res.left))
    attachments.value = attachments.value.filter((a) => a.id !== id)
  }

  const resolveImageUrl = (src: string): string | null =>
    src.startsWith(ATTACHMENT_PREFIX) ? (dataUrlCache.value[src.slice(ATTACHMENT_PREFIX.length)] ?? null) : src

  return {
    attachments, pendingAttachments, dataUrlCache, uploading, resetAttachments,
    loadAttachments, uploadImageFile, flushPendingAttachments, removeAttachment, resolveImageUrl,
  }
}
