import { onUnmounted } from 'vue'
import type { JiraProjectDto, JiraRemoteProjectDto } from '../../api'
import { buildJiraDrafts } from './jiraProjectHelpers'
import {
  createJiraLinksState,
  loadJiraLinksForProject,
  performLinkAndSyncJira,
  performSaveJiraDraft,
  performSearchJiraRemote,
  performSyncJiraProject,
  performUnlinkJiraProject,
} from './jiraProjectActions'

export function useProjectJiraLinks() {
  const s = createJiraLinksState()
  let searchDebounceTimer: number | null = null

  const clearSearchDebounce = () => {
    if (searchDebounceTimer !== null) {
      window.clearTimeout(searchDebounceTimer)
      searchDebounceTimer = null
    }
  }
  onUnmounted(clearSearchDebounce)

  const searchRemote = async () => {
    clearSearchDebounce()
    await performSearchJiraRemote(s)
  }

  const scheduleRemoteSearch = () => {
    clearSearchDebounce()
    if (!s.selectedConnectionId.value) return
    searchDebounceTimer = window.setTimeout(() => {
      searchDebounceTimer = null
      void searchRemote()
    }, 350)
  }

  const resetDraft = (jp: JiraProjectDto) => {
    s.drafts.value[jp.id] = buildJiraDrafts([jp])[jp.id]
  }

  const isDraftDirty = (jp: JiraProjectDto): boolean => {
    const d = s.drafts.value[jp.id]
    if (!d) return false
    return (
      d.defaultActivityId !== (jp.default_activity_id ?? '') ||
      d.syncScope !== jp.sync_scope ||
      d.jqlFilter.trim() !== (jp.jql_filter ?? '')
    )
  }

  const isAlreadyLinked = (remote: JiraRemoteProjectDto): boolean =>
    s.linkedProjects.value.some(
      (jp) =>
        jp.connection_id === s.selectedConnectionId.value &&
        jp.jira_project_key === remote.key
    )

  return {
    ...s,
    loadForProject: (projectId: string) => loadJiraLinksForProject(s, projectId),
    isDraftDirty,
    resetDraft,
    saveDraft: (projectId: string, id: string) => performSaveJiraDraft(s, projectId, id),
    syncSingle: (projectId: string, id: string) => performSyncJiraProject(s, projectId, id),
    unlinkSingle: (projectId: string, id: string) => performUnlinkJiraProject(s, projectId, id),
    searchRemote,
    scheduleRemoteSearch,
    linkAndSync: (projectId: string) => performLinkAndSyncJira(s, projectId),
    isAlreadyLinked,
  }
}
