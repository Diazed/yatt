import { ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  createGitLabConnection,
  deleteGitLabConnection,
  getGitLabConnections,
  syncAllGitLabRepos,
  testGitLabConnection,
  updateGitLabConnection,
  type GitLabConnectionDto,
  type GitLabUserTestDto,
  type SyncResultDto,
} from '../../api'

const EVENT_REPOS_UPDATED = 'gitlab-repos-updated'
const EVENT_TODOS_UPDATED = 'todos-updated'

export interface SaveGitLabConnectionPayload {
  id?: string
  name: string
  baseUrl: string
  token: string | null
  allowInsecure: boolean
}

async function testConnectionRequest(
  baseUrl: string,
  token: string,
  allowInsecure = false
): Promise<{ ok: true; data: GitLabUserTestDto } | { ok: false; error: string }> {
  const res = await testGitLabConnection(baseUrl, token, allowInsecure)()
  if (E.isRight(res)) {
    return { ok: true, data: res.right }
  }
  return { ok: false, error: res.left.code }
}

async function saveConnectionRequest(
  payload: SaveGitLabConnectionPayload,
  reloadConnections: () => Promise<void>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = payload.id
    ? await updateGitLabConnection(
        payload.id,
        payload.name,
        payload.baseUrl,
        payload.token,
        payload.allowInsecure
      )()
    : await createGitLabConnection(
        payload.name,
        payload.baseUrl,
        payload.token ?? '',
        payload.allowInsecure
      )()

  if (E.isRight(res)) {
    await reloadConnections()
    return { ok: true }
  }
  return { ok: false, error: res.left.code }
}

async function removeConnectionRequest(
  id: string,
  reloadConnections: () => Promise<void>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await deleteGitLabConnection(id)()
  if (E.isRight(res)) {
    await reloadConnections()
    window.dispatchEvent(new Event(EVENT_REPOS_UPDATED))
    return { ok: true }
  }
  return { ok: false, error: res.left.code }
}

export function useGitLabSettings() {
  const connections = ref<GitLabConnectionDto[]>([])
  const loadingConnections = ref(false)
  const connectionsError = ref<string | null>(null)
  const syncingAll = ref(false)
  const syncResult = ref<SyncResultDto | null>(null)
  const syncError = ref<string | null>(null)

  const loadConnections = async () => {
    loadingConnections.value = true
    connectionsError.value = null
    const res = await getGitLabConnections()()
    loadingConnections.value = false
    if (E.isRight(res)) {
      connections.value = res.right
    } else {
      connectionsError.value = res.left.code
    }
  }

  const syncAllNow = async () => {
    syncingAll.value = true
    syncResult.value = null
    syncError.value = null
    const res = await syncAllGitLabRepos()()
    syncingAll.value = false

    if (E.isRight(res)) {
      syncResult.value = res.right
      window.dispatchEvent(new Event(EVENT_TODOS_UPDATED))
      window.dispatchEvent(new Event(EVENT_REPOS_UPDATED))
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
    saveConnection: (payload: SaveGitLabConnectionPayload) =>
      saveConnectionRequest(payload, loadConnections),
    removeConnection: (id: string) =>
      removeConnectionRequest(id, loadConnections),
    syncAllNow,
  }
}
