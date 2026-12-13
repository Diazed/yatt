import { onMounted, onUnmounted } from 'vue'
import * as E from 'fp-ts/Either'
import { getSettings } from '../../setting/api'
import { getGitLabRepos } from '../api'
import { getJiraProjects } from '../../jira/api'
import { syncAllIntegrations } from '../../todo/api'

const DEFAULT_INTERVAL_MINUTES = 15
const STARTUP_DELAY_MS = 2000

async function executeScheduledSync(isUnmounted: () => boolean): Promise<void> {
  const [reposRes, jiraRes] = await Promise.all([
    getGitLabRepos(null)(),
    getJiraProjects(null)(),
  ])
  const hasRepos = E.isRight(reposRes) && reposRes.right.length > 0
  const hasJira = E.isRight(jiraRes) && jiraRes.right.length > 0
  if ((!hasRepos && !hasJira) || isUnmounted()) {
    return
  }

  const res = await syncAllIntegrations()()
  if (E.isLeft(res)) return

  const r = res.right
  const changed =
    r.created_todos + r.updated_todos + r.closed_todos + r.reopened_todos
  if (changed > 0) {
    window.dispatchEvent(new Event('todos-updated'))
  }
  if (r.synced_repos > 0) {
    window.dispatchEvent(new Event('gitlab-repos-updated'))
    window.dispatchEvent(new Event('jira-projects-updated'))
  }
}

async function fetchAutoSyncConfig(): Promise<{
  syncOnStartup: boolean
  intervalMinutes: number
}> {
  let syncOnStartup = true
  let intervalMinutes = DEFAULT_INTERVAL_MINUTES

  const settingsRes = await getSettings()()
  if (E.isRight(settingsRes)) {
    const map = new Map(settingsRes.right.map((s) => [s.key, s.value]))
    syncOnStartup = map.get('gitlab_sync_on_startup') !== 'false'

    const rawInterval = map.get('gitlab_sync_interval_minutes')
    if (rawInterval !== undefined) {
      const parsed = Number.parseInt(rawInterval, 10)
      if (!Number.isNaN(parsed) && parsed >= 0) {
        intervalMinutes = parsed
      }
    }
  }

  return { syncOnStartup, intervalMinutes }
}

export function useGitLabAutoSync() {
  let startupTimeoutId: number | null = null
  let intervalId: number | null = null
  let isSyncing = false
  let isUnmounted = false

  const clearScheduledInterval = () => {
    if (intervalId !== null) {
      window.clearInterval(intervalId)
      intervalId = null
    }
  }

  const runSync = async () => {
    if (isSyncing || isUnmounted) return
    isSyncing = true
    try {
      await executeScheduledSync(() => isUnmounted)
    } finally {
      isSyncing = false
    }
  }

  const loadConfigAndSchedule = async (): Promise<{ syncOnStartup: boolean }> => {
    clearScheduledInterval()
    const { syncOnStartup, intervalMinutes } = await fetchAutoSyncConfig()

    if (!isUnmounted && intervalMinutes > 0) {
      intervalId = window.setInterval(() => {
        void runSync()
      }, intervalMinutes * 60 * 1000)
    }

    return { syncOnStartup }
  }

  const handleSettingsUpdated = () => {
    void loadConfigAndSchedule()
  }

  onMounted(async () => {
    window.addEventListener('gitlab-settings-updated', handleSettingsUpdated)
    const { syncOnStartup } = await loadConfigAndSchedule()
    if (!isUnmounted && syncOnStartup) {
      startupTimeoutId = window.setTimeout(() => {
        startupTimeoutId = null
        void runSync()
      }, STARTUP_DELAY_MS)
    }
  })

  onUnmounted(() => {
    isUnmounted = true
    window.removeEventListener('gitlab-settings-updated', handleSettingsUpdated)
    if (startupTimeoutId !== null) {
      window.clearTimeout(startupTimeoutId)
      startupTimeoutId = null
    }
    clearScheduledInterval()
  })
}
