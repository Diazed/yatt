import { ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  createJiraConnection,
  deleteJiraConnection,
  getJiraConnections,
  testJiraConnection,
  updateJiraConnection,
  type JiraAuthType,
  type JiraConnectionDto,
  type JiraUserTestDto,
} from '../../api'
import { syncAllIntegrations } from '../../../todo/api'
import type { SyncResultDto } from '../../../gitlab/api'

const EVENT_PROJECTS_UPDATED = 'jira-projects-updated'
const EVENT_TODOS_UPDATED = 'todos-updated'

export interface SaveJiraConnectionPayload {
  id?: string
  name: string
  baseUrl: string
  authType: JiraAuthType
  email: string | null
  token: string | null
  allowInsecure: boolean
}

async function testConnectionRequest(payload: {
  baseUrl: string
  authType: JiraAuthType
  email: string | null
  token: string
  allowInsecure: boolean
}): Promise<{ ok: true; data: JiraUserTestDto } | { ok: false; error: string }> {
  const res = await testJiraConnection(payload)()
  return E.isRight(res)
    ? { ok: true, data: res.right }
    : { ok: false, error: res.left.code }
}

async function saveConnectionRequest(
  payload: SaveJiraConnectionPayload,
  reload: () => Promise<void>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = payload.id
    ? await updateJiraConnection({
        id: payload.id,
        name: payload.name,
        baseUrl: payload.baseUrl,
        authType: payload.authType,
        email: payload.email,
        token: payload.token,
        allowInsecure: payload.allowInsecure,
      })()
    : await createJiraConnection({
        name: payload.name,
        baseUrl: payload.baseUrl,
        authType: payload.authType,
        email: payload.email,
        token: payload.token ?? '',
        allowInsecure: payload.allowInsecure,
      })()

  if (E.isRight(res)) {
    await reload()
    return { ok: true }
  }
  return { ok: false, error: res.left.code }
}

export function useJiraSettings() {
  const connections = ref<JiraConnectionDto[]>([])
  const loadingConnections = ref(false)
  const connectionsError = ref<string | null>(null)
  const syncingAll = ref(false)
  const syncResult = ref<SyncResultDto | null>(null)
  const syncError = ref<string | null>(null)

  const loadConnections = async () => {
    loadingConnections.value = true
    connectionsError.value = null
    const res = await getJiraConnections()()
    loadingConnections.value = false
    if (E.isRight(res)) {
      connections.value = res.right
    } else {
      connectionsError.value = res.left.code
    }
  }

  const removeConnection = async (
    id: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    const res = await deleteJiraConnection(id)()
    if (E.isRight(res)) {
      await loadConnections()
      window.dispatchEvent(new Event(EVENT_PROJECTS_UPDATED))
      return { ok: true }
    }
    return { ok: false, error: res.left.code }
  }

  const syncAllNow = async () => {
    syncingAll.value = true
    syncResult.value = null
    syncError.value = null
    const res = await syncAllIntegrations()()
    syncingAll.value = false

    if (E.isRight(res)) {
      syncResult.value = res.right
      window.dispatchEvent(new Event(EVENT_TODOS_UPDATED))
      window.dispatchEvent(new Event(EVENT_PROJECTS_UPDATED))
    } else {
      syncError.value = res.left.code
    }
  }

  return {
    connections,
    loadingConnections,
    connectionsError,
    syncingAll,
    syncResult,
    syncError,
    loadConnections,
    testConnection: testConnectionRequest,
    saveConnection: (payload: SaveJiraConnectionPayload) =>
      saveConnectionRequest(payload, loadConnections),
    removeConnection,
    syncAllNow,
  }
}
