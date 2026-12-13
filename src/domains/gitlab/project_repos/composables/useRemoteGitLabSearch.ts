import { onUnmounted, ref, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  linkGitLabRepo,
  searchGitLabRemoteProjects,
  syncGitLabRepo,
  type GitLabRemoteProjectDto,
  type GitLabRepoDto,
} from '../../api'
import {
  buildLinkSyncFeedback,
  dispatchRepoUpdatedEvents,
  type RepoStatusFeedback,
} from './gitLabRepoHelpers'

interface RemoteSearchState {
  selectedConnectionId: Ref<string>
  searchQuery: Ref<string>
  searchingRemote: Ref<boolean>
  remoteProjects: Ref<GitLabRemoteProjectDto[]>
  searchError: Ref<string | null>
  hasSearched: Ref<boolean>
  selectedRemoteProject: Ref<GitLabRemoteProjectDto | null>
  newDefaultActivityId: Ref<string>
  newSyncScope: Ref<string>
  newLabelFilter: Ref<string>
  newExcludeLabelFilter: Ref<string>
  newSyncMergeRequests: Ref<boolean>
  newMrSyncScope: Ref<string>
  linking: Ref<boolean>
  linkFeedback: Ref<RepoStatusFeedback | null>
}

const createRemoteSearchState = (): RemoteSearchState => ({
  selectedConnectionId: ref(''), searchQuery: ref(''), searchingRemote: ref(false),
  remoteProjects: ref<GitLabRemoteProjectDto[]>([]), searchError: ref<string | null>(null),
  hasSearched: ref(false), selectedRemoteProject: ref<GitLabRemoteProjectDto | null>(null),
  newDefaultActivityId: ref(''), newSyncScope: ref('assigned_to_me'),
  newLabelFilter: ref(''), newExcludeLabelFilter: ref(''),
  newSyncMergeRequests: ref(false), newMrSyncScope: ref('assigned_to_me,reviewer'),
  linking: ref(false), linkFeedback: ref<RepoStatusFeedback | null>(null),
})

async function performRemoteSearch(state: RemoteSearchState) {
  if (!state.selectedConnectionId.value) return
  state.searchingRemote.value = true
  state.searchError.value = null
  state.hasSearched.value = true
  const query = state.searchQuery.value.trim()
  const res = await searchGitLabRemoteProjects(state.selectedConnectionId.value, query || null)()
  state.searchingRemote.value = false
  if (E.isRight(res)) state.remoteProjects.value = res.right
  else { state.remoteProjects.value = []; state.searchError.value = res.left.code }
}

async function performLinkAndSync(
  state: RemoteSearchState,
  projectId: string,
  reloadReposOnly: (projectId: string) => Promise<void>
): Promise<boolean> {
  const remote = state.selectedRemoteProject.value
  if (!state.selectedConnectionId.value || !remote) return false
  state.linking.value = true
  state.linkFeedback.value = null

  const linkRes = await linkGitLabRepo({
    connectionId: state.selectedConnectionId.value,
    projectId,
    defaultActivityId: state.newDefaultActivityId.value || null,
    gitlabProjectId: remote.id,
    pathWithNamespace: remote.path_with_namespace,
    name: remote.name,
    syncScope: state.newSyncScope.value,
    labelFilter: state.newLabelFilter.value.trim() || null,
    excludeLabelFilter: state.newExcludeLabelFilter.value.trim() || null,
    syncMergeRequests: state.newSyncMergeRequests.value,
    mrSyncScope: state.newMrSyncScope.value,
  })()

  if (E.isLeft(linkRes)) {
    state.linking.value = false
    state.linkFeedback.value = { type: 'error', text: linkRes.left.code }
    return false
  }
  const syncRes = await syncGitLabRepo(linkRes.right.id)()
  state.linking.value = false
  await reloadReposOnly(projectId)
  dispatchRepoUpdatedEvents(true)
  state.selectedRemoteProject.value = null
  state.newLabelFilter.value = ''
  state.newExcludeLabelFilter.value = ''
  state.linkFeedback.value = buildLinkSyncFeedback(syncRes)
  return true
}

export function useRemoteGitLabSearch(
  linkedRepos: Ref<GitLabRepoDto[]>,
  reloadReposOnly: (projectId: string) => Promise<void>
) {
  const state = createRemoteSearchState()
  let searchDebounceTimer: number | null = null
  const clearSearchDebounce = () => {
    if (searchDebounceTimer !== null) {
      window.clearTimeout(searchDebounceTimer)
      searchDebounceTimer = null
    }
  }
  onUnmounted(clearSearchDebounce)

  const resetLinkForm = () => {
    clearSearchDebounce()
    state.searchQuery.value = ''
    state.remoteProjects.value = []
    state.searchError.value = null
    state.hasSearched.value = false
    state.selectedRemoteProject.value = null
    state.newDefaultActivityId.value = ''
    state.newSyncScope.value = 'assigned_to_me'
    state.newLabelFilter.value = ''
    state.newExcludeLabelFilter.value = ''
    state.newSyncMergeRequests.value = false
    state.newMrSyncScope.value = 'assigned_to_me,reviewer'
    state.linkFeedback.value = null
  }

  const searchRemote = async () => { clearSearchDebounce(); await performRemoteSearch(state) }
  const scheduleRemoteSearch = () => {
    clearSearchDebounce()
    if (!state.selectedConnectionId.value) return
    searchDebounceTimer = window.setTimeout(() => { searchDebounceTimer = null; void searchRemote() }, 350)
  }
  const isAlreadyLinked = (remote: GitLabRemoteProjectDto): boolean =>
    linkedRepos.value.some((r) => r.connection_id === state.selectedConnectionId.value && r.gitlab_project_id === remote.id)

  return {
    ...state, resetLinkForm, isAlreadyLinked, searchRemote, scheduleRemoteSearch,
    linkAndSyncRepo: (projectId: string) => performLinkAndSync(state, projectId, reloadReposOnly),
  }
}
