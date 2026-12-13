import { computed, ref, type Ref } from 'vue'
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
import { setSetting } from '../../../setting/api'
import { useSettings } from '../../../setting/composables/useSettings'

const EVENT_SETTINGS_UPDATED = 'gitlab-settings-updated'
const EVENT_REPOS_UPDATED = 'gitlab-repos-updated'
const EVENT_TODOS_UPDATED = 'todos-updated'

interface SaveConnectionPayload {
  id?: string
  name: string
  baseUrl: string
  token: string | null
}

async function persistSettingValue(
  settings: Ref<Record<string, string>>,
  key: string,
  value: string
) {
  settings.value[key] = value
  const res = await setSetting(key, value)()
  if (E.isRight(res)) {
    window.dispatchEvent(new Event(EVENT_SETTINGS_UPDATED))
  }
}

async function testConnectionRequest(
  baseUrl: string,
  token: string
): Promise<{ ok: true; data: GitLabUserTestDto } | { ok: false; error: string }> {
  const res = await testGitLabConnection(baseUrl, token)()
  if (E.isRight(res)) {
    return { ok: true, data: res.right }
  }
  return { ok: false, error: res.left.code }
}

async function saveConnectionRequest(
  payload: SaveConnectionPayload,
  reloadConnections: () => Promise<void>
): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = payload.id
    ? await updateGitLabConnection(
        payload.id,
        payload.name,
        payload.baseUrl,
        payload.token
      )()
    : await createGitLabConnection(
        payload.name,
        payload.baseUrl,
        payload.token ?? ''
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
  const { settings } = useSettings()

  const connections = ref<GitLabConnectionDto[]>([])
  const loadingConnections = ref(false)
  const connectionsError = ref<string | null>(null)
  const syncingAll = ref(false)
  const syncResult = ref<SyncResultDto | null>(null)
  const syncError = ref<string | null>(null)

  const syncIntervalMinutes = computed({
    get: () => settings.value.gitlab_sync_interval_minutes ?? '15',
    set: (val: string) => {
      void persistSettingValue(settings, 'gitlab_sync_interval_minutes', val)
    },
  })

  const syncOnStartup = computed({
    get: () => settings.value.gitlab_sync_on_startup !== 'false',
    set: (val: boolean) => {
      void persistSettingValue(
        settings,
        'gitlab_sync_on_startup',
        val ? 'true' : 'false'
      )
    },
  })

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
    syncIntervalMinutes,
    syncOnStartup,
    loadConnections,
    testConnection: testConnectionRequest,
    saveConnection: (payload: SaveConnectionPayload) =>
      saveConnectionRequest(payload, loadConnections),
    removeConnection: (id: string) =>
      removeConnectionRequest(id, loadConnections),
    syncAllNow,
  }
}
