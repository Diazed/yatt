import { computed, ref, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  getGitLabConnections,
  getGitLabRepos,
  type SyncResultDto,
} from '../../../gitlab/api'
import { getJiraConnections, getJiraProjects } from '../../../jira/api'
import { syncAllIntegrations } from '../../../todo/api'
import { setSetting } from '../../api'
import { useSettings } from '../../composables/useSettings'

const EVENT_SETTINGS_UPDATED = 'gitlab-settings-updated'
const EVENT_TODOS_UPDATED = 'todos-updated'
const EVENT_GITLAB_REPOS_UPDATED = 'gitlab-repos-updated'
const EVENT_JIRA_PROJECTS_UPDATED = 'jira-projects-updated'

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

export function useIntegrationsSyncSettings() {
  const { settings } = useSettings()

  const gitlabConnectionCount = ref(0)
  const gitlabRepoCount = ref(0)
  const jiraConnectionCount = ref(0)
  const jiraProjectCount = ref(0)
  const loadingCounts = ref(false)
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

  const loadIntegrationCounts = async () => {
    loadingCounts.value = true
    const [glConns, glRepos, jiraConns, jiraProjs] = await Promise.all([
      getGitLabConnections()(),
      getGitLabRepos()(),
      getJiraConnections()(),
      getJiraProjects()(),
    ])
    loadingCounts.value = false

    if (E.isRight(glConns)) gitlabConnectionCount.value = glConns.right.length
    if (E.isRight(glRepos)) gitlabRepoCount.value = glRepos.right.length
    if (E.isRight(jiraConns)) jiraConnectionCount.value = jiraConns.right.length
    if (E.isRight(jiraProjs)) jiraProjectCount.value = jiraProjs.right.length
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
      window.dispatchEvent(new Event(EVENT_GITLAB_REPOS_UPDATED))
      window.dispatchEvent(new Event(EVENT_JIRA_PROJECTS_UPDATED))
    } else {
      syncError.value = res.left.code
    }
  }

  return {
    syncIntervalMinutes,
    syncOnStartup,
    gitlabConnectionCount,
    gitlabRepoCount,
    jiraConnectionCount,
    jiraProjectCount,
    loadingCounts,
    syncingAll,
    syncResult,
    syncError,
    loadIntegrationCounts,
    syncAllNow,
  }
}
