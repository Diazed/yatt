import { ref, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  getGitLabRepos,
  syncGitLabRepo,
  unlinkGitLabRepo,
  updateGitLabRepo,
  type GitLabRepoDto,
} from '../../api'
import {
  buildRepoDrafts,
  dispatchRepoUpdatedEvents,
  formatRepoSyncSummary,
  type RepoDraft,
  type RepoStatusFeedback,
} from './gitLabRepoHelpers'

interface LinkedReposState {
  linkedRepos: Ref<GitLabRepoDto[]>
  repoDrafts: Ref<Record<string, RepoDraft>>
  savingRepoIds: Ref<Record<string, boolean>>
  syncingRepoIds: Ref<Record<string, boolean>>
  unlinkingRepoIds: Ref<Record<string, boolean>>
  repoFeedback: Ref<Record<string, RepoStatusFeedback>>
}

async function reloadRepos(state: LinkedReposState, projectId: string) {
  const res = await getGitLabRepos(projectId)()
  if (E.isRight(res)) {
    state.linkedRepos.value = res.right
    state.repoDrafts.value = buildRepoDrafts(res.right)
  }
}

async function performSaveRepoDraft(
  state: LinkedReposState,
  projectId: string,
  repoId: string
) {
  const draft = state.repoDrafts.value[repoId]
  if (!draft) return

  state.savingRepoIds.value[repoId] = true
  const res = await updateGitLabRepo({
    id: repoId,
    defaultActivityId: draft.defaultActivityId || null,
    syncScope: draft.syncScope,
    labelFilter: draft.labelFilter.trim() || null,
    excludeLabelFilter: draft.excludeLabelFilter.trim() || null,
    syncMergeRequests: draft.syncMergeRequests,
    mrSyncScope: draft.mrSyncScope,
  })()
  state.savingRepoIds.value[repoId] = false

  if (E.isRight(res)) {
    await reloadRepos(state, projectId)
    state.repoFeedback.value[repoId] = {
      type: 'success',
      text: 'Einstellungen gespeichert.',
    }
    dispatchRepoUpdatedEvents(false)
  } else {
    state.repoFeedback.value[repoId] = {
      type: 'error',
      text: res.left.code,
    }
  }
}

async function performSyncRepo(
  state: LinkedReposState,
  projectId: string,
  repoId: string
) {
  state.syncingRepoIds.value[repoId] = true
  const res = await syncGitLabRepo(repoId)()
  state.syncingRepoIds.value[repoId] = false

  if (E.isRight(res)) {
    await reloadRepos(state, projectId)
    state.repoFeedback.value[repoId] = {
      type: res.right.errors.length > 0 ? 'error' : 'success',
      text: formatRepoSyncSummary(res.right),
    }
    dispatchRepoUpdatedEvents(true)
  } else {
    state.repoFeedback.value[repoId] = {
      type: 'error',
      text: res.left.code,
    }
  }
}

async function performUnlinkRepo(
  state: LinkedReposState,
  projectId: string,
  repoId: string
) {
  state.unlinkingRepoIds.value[repoId] = true
  const res = await unlinkGitLabRepo(repoId)()
  state.unlinkingRepoIds.value[repoId] = false

  if (E.isRight(res)) {
    delete state.repoFeedback.value[repoId]
    await reloadRepos(state, projectId)
    dispatchRepoUpdatedEvents(false)
  } else {
    state.repoFeedback.value[repoId] = {
      type: 'error',
      text: res.left.code,
    }
  }
}

export function useLinkedGitLabRepos() {
  const state: LinkedReposState = {
    linkedRepos: ref<GitLabRepoDto[]>([]),
    repoDrafts: ref<Record<string, RepoDraft>>({}),
    savingRepoIds: ref<Record<string, boolean>>({}),
    syncingRepoIds: ref<Record<string, boolean>>({}),
    unlinkingRepoIds: ref<Record<string, boolean>>({}),
    repoFeedback: ref<Record<string, RepoStatusFeedback>>({}),
  }

  const applyLinkedRepos = (repos: GitLabRepoDto[]) => {
    state.linkedRepos.value = repos
    state.repoDrafts.value = buildRepoDrafts(repos)
  }

  const isDraftDirty = (repo: GitLabRepoDto): boolean => {
    const draft = state.repoDrafts.value[repo.id]
    if (!draft) return false
    return (
      draft.defaultActivityId !== (repo.default_activity_id ?? '') ||
      draft.syncScope !== repo.sync_scope ||
      draft.labelFilter.trim() !== (repo.label_filter ?? '') ||
      draft.excludeLabelFilter.trim() !== (repo.exclude_label_filter ?? '') ||
      draft.syncMergeRequests !== repo.sync_merge_requests ||
      draft.mrSyncScope !== repo.mr_sync_scope
    )
  }

  const resetRepoDraft = (repo: GitLabRepoDto) => {
    state.repoDrafts.value[repo.id] = buildRepoDrafts([repo])[repo.id]
  }

  return {
    ...state,
    applyLinkedRepos,
    resetRepoDraft,
    reloadReposOnly: (projectId: string) => reloadRepos(state, projectId),
    resetRepoFeedback: () => {
      state.repoFeedback.value = {}
    },
    isDraftDirty,
    saveRepoDraft: (projectId: string, repoId: string) =>
      performSaveRepoDraft(state, projectId, repoId),
    syncSingleRepo: (projectId: string, repoId: string) =>
      performSyncRepo(state, projectId, repoId),
    unlinkSingleRepo: (projectId: string, repoId: string) =>
      performUnlinkRepo(state, projectId, repoId),
  }
}
