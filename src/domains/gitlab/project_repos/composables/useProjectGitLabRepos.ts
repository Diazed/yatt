import { ref } from 'vue'
import * as E from 'fp-ts/Either'
import { getActivities, type Activity } from '../../../activity/api'
import {
  getGitLabConnections,
  getGitLabRepos,
  type GitLabConnectionDto,
} from '../../api'
import { useLinkedGitLabRepos } from './useLinkedGitLabRepos'
import { useRemoteGitLabSearch } from './useRemoteGitLabSearch'

export function useProjectGitLabRepos() {
  const loading = ref(false)
  const loadError = ref<string | null>(null)
  const activities = ref<Activity[]>([])
  const connections = ref<GitLabConnectionDto[]>([])

  const linked = useLinkedGitLabRepos()
  const remote = useRemoteGitLabSearch(
    linked.linkedRepos,
    linked.reloadReposOnly
  )

  const loadForProject = async (projectId: string) => {
    loading.value = true
    loadError.value = null
    linked.resetRepoFeedback()
    remote.resetLinkForm()

    const [reposRes, activitiesRes, connectionsRes] = await Promise.all([
      getGitLabRepos(projectId)(),
      getActivities(projectId)(),
      getGitLabConnections()(),
    ])
    loading.value = false

    if (E.isRight(reposRes)) {
      linked.applyLinkedRepos(reposRes.right)
    } else {
      loadError.value = reposRes.left.code
    }

    activities.value = E.isRight(activitiesRes) ? activitiesRes.right : []

    if (E.isRight(connectionsRes)) {
      connections.value = connectionsRes.right
      remote.selectedConnectionId.value = connectionsRes.right[0]?.id ?? ''
    } else {
      connections.value = []
      remote.selectedConnectionId.value = ''
    }
  }

  return {
    loading,
    loadError,
    activities,
    connections,
    linkedRepos: linked.linkedRepos,
    repoDrafts: linked.repoDrafts,
    savingRepoIds: linked.savingRepoIds,
    syncingRepoIds: linked.syncingRepoIds,
    unlinkingRepoIds: linked.unlinkingRepoIds,
    repoFeedback: linked.repoFeedback,
    isDraftDirty: linked.isDraftDirty,
    resetRepoDraft: linked.resetRepoDraft,
    saveRepoDraft: linked.saveRepoDraft,
    syncSingleRepo: linked.syncSingleRepo,
    unlinkSingleRepo: linked.unlinkSingleRepo,
    selectedConnectionId: remote.selectedConnectionId,
    searchQuery: remote.searchQuery,
    searchingRemote: remote.searchingRemote,
    remoteProjects: remote.remoteProjects,
    searchError: remote.searchError,
    hasSearched: remote.hasSearched,
    selectedRemoteProject: remote.selectedRemoteProject,
    newDefaultActivityId: remote.newDefaultActivityId,
    newSyncScope: remote.newSyncScope,
    newLabelFilter: remote.newLabelFilter,
    newExcludeLabelFilter: remote.newExcludeLabelFilter,
    newSyncMergeRequests: remote.newSyncMergeRequests,
    newMrSyncScope: remote.newMrSyncScope,
    linking: remote.linking,
    linkFeedback: remote.linkFeedback,
    isAlreadyLinked: remote.isAlreadyLinked,
    searchRemote: remote.searchRemote,
    scheduleRemoteSearch: remote.scheduleRemoteSearch,
    linkAndSyncRepo: remote.linkAndSyncRepo,
    loadForProject,
  }
}
