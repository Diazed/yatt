import { ref, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import { getActivities, type Activity } from '../../../activity/api'
import {
  getJiraConnections, getJiraProjects, linkJiraProject, searchJiraRemoteProjects,
  syncJiraProject, unlinkJiraProject, updateJiraProject,
  type JiraConnectionDto, type JiraProjectDto, type JiraRemoteProjectDto,
} from '../../api'
import {
  buildJiraDrafts, buildJiraLinkFeedback, dispatchJiraUpdatedEvents,
  formatJiraSyncSummary, type JiraProjectDraft, type JiraStatusFeedback,
} from './jiraProjectHelpers'

export interface JiraLinksState {
  loading: Ref<boolean>
  loadError: Ref<string | null>
  activities: Ref<Activity[]>
  connections: Ref<JiraConnectionDto[]>
  linkedProjects: Ref<JiraProjectDto[]>
  drafts: Ref<Record<string, JiraProjectDraft>>
  savingIds: Ref<Record<string, boolean>>
  syncingIds: Ref<Record<string, boolean>>
  unlinkingIds: Ref<Record<string, boolean>>
  feedbackById: Ref<Record<string, JiraStatusFeedback>>
  selectedConnectionId: Ref<string>
  searchQuery: Ref<string>
  searchingRemote: Ref<boolean>
  remoteProjects: Ref<JiraRemoteProjectDto[]>
  searchError: Ref<string | null>
  hasSearched: Ref<boolean>
  selectedRemote: Ref<JiraRemoteProjectDto | null>
  newDefaultActivityId: Ref<string>
  newSyncScope: Ref<string>
  newJqlFilter: Ref<string>
  linking: Ref<boolean>
  linkFeedback: Ref<JiraStatusFeedback | null>
}

export const createJiraLinksState = (): JiraLinksState => ({
  loading: ref(false), loadError: ref<string | null>(null), activities: ref<Activity[]>([]),
  connections: ref<JiraConnectionDto[]>([]), linkedProjects: ref<JiraProjectDto[]>([]),
  drafts: ref<Record<string, JiraProjectDraft>>({}), savingIds: ref<Record<string, boolean>>({}),
  syncingIds: ref<Record<string, boolean>>({}), unlinkingIds: ref<Record<string, boolean>>({}),
  feedbackById: ref<Record<string, JiraStatusFeedback>>({}), selectedConnectionId: ref(''),
  searchQuery: ref(''), searchingRemote: ref(false), remoteProjects: ref<JiraRemoteProjectDto[]>([]),
  searchError: ref<string | null>(null), hasSearched: ref(false),
  selectedRemote: ref<JiraRemoteProjectDto | null>(null), newDefaultActivityId: ref(''),
  newSyncScope: ref('assigned_to_me'), newJqlFilter: ref(''), linking: ref(false),
  linkFeedback: ref<JiraStatusFeedback | null>(null),
})

async function reloadLinkedJiraProjects(s: JiraLinksState, projectId: string) {
  const res = await getJiraProjects(projectId)()
  if (E.isRight(res)) {
    s.linkedProjects.value = res.right
    s.drafts.value = buildJiraDrafts(res.right)
  }
}

export async function loadJiraLinksForProject(s: JiraLinksState, projectId: string) {
  s.loading.value = true; s.loadError.value = null; s.feedbackById.value = {}
  s.linkFeedback.value = null; s.selectedRemote.value = null
  const [projRes, actRes, connRes] = await Promise.all([
    getJiraProjects(projectId)(), getActivities(projectId)(), getJiraConnections()(),
  ])
  s.loading.value = false
  if (E.isRight(projRes)) {
    s.linkedProjects.value = projRes.right; s.drafts.value = buildJiraDrafts(projRes.right)
  } else s.loadError.value = projRes.left.code
  s.activities.value = E.isRight(actRes) ? actRes.right : []
  s.connections.value = E.isRight(connRes) ? connRes.right : []
  s.selectedConnectionId.value = s.connections.value[0]?.id ?? ''
}

export async function performSaveJiraDraft(s: JiraLinksState, projectId: string, id: string) {
  const d = s.drafts.value[id]
  if (!d) return
  s.savingIds.value[id] = true
  const res = await updateJiraProject({
    id, defaultActivityId: d.defaultActivityId || null,
    syncScope: d.syncScope, jqlFilter: d.jqlFilter.trim() || null,
  })()
  s.savingIds.value[id] = false
  if (E.isRight(res)) {
    await reloadLinkedJiraProjects(s, projectId)
    s.feedbackById.value[id] = { type: 'success', text: 'Einstellungen gespeichert.' }
    dispatchJiraUpdatedEvents(false)
  } else s.feedbackById.value[id] = { type: 'error', text: res.left.code }
}

export async function performSyncJiraProject(s: JiraLinksState, projectId: string, id: string) {
  s.syncingIds.value[id] = true
  const res = await syncJiraProject(id)()
  s.syncingIds.value[id] = false
  if (E.isRight(res)) {
    await reloadLinkedJiraProjects(s, projectId)
    s.feedbackById.value[id] = {
      type: res.right.errors.length > 0 ? 'error' : 'success',
      text: formatJiraSyncSummary(res.right),
    }
    dispatchJiraUpdatedEvents(true)
  } else s.feedbackById.value[id] = { type: 'error', text: res.left.code }
}

export async function performUnlinkJiraProject(s: JiraLinksState, projectId: string, id: string) {
  s.unlinkingIds.value[id] = true
  const res = await unlinkJiraProject(id)()
  s.unlinkingIds.value[id] = false
  if (E.isRight(res)) {
    delete s.feedbackById.value[id]
    await reloadLinkedJiraProjects(s, projectId)
    dispatchJiraUpdatedEvents(false)
  } else s.feedbackById.value[id] = { type: 'error', text: res.left.code }
}

export async function performSearchJiraRemote(s: JiraLinksState) {
  if (!s.selectedConnectionId.value) return
  s.searchingRemote.value = true; s.searchError.value = null; s.hasSearched.value = true
  const res = await searchJiraRemoteProjects(s.selectedConnectionId.value, s.searchQuery.value.trim() || null)()
  s.searchingRemote.value = false
  if (E.isRight(res)) s.remoteProjects.value = res.right
  else { s.remoteProjects.value = []; s.searchError.value = res.left.code }
}

export async function performLinkAndSyncJira(s: JiraLinksState, projectId: string): Promise<boolean> {
  const remote = s.selectedRemote.value
  if (!s.selectedConnectionId.value || !remote) return false
  s.linking.value = true; s.linkFeedback.value = null
  const linkRes = await linkJiraProject({
    connectionId: s.selectedConnectionId.value, projectId,
    defaultActivityId: s.newDefaultActivityId.value || null, jiraProjectKey: remote.key,
    name: remote.name, syncScope: s.newSyncScope.value, jqlFilter: s.newJqlFilter.value.trim() || null,
  })()
  if (E.isLeft(linkRes)) {
    s.linking.value = false; s.linkFeedback.value = { type: 'error', text: linkRes.left.code }; return false
  }
  const syncRes = await syncJiraProject(linkRes.right.id)()
  s.linking.value = false
  await reloadLinkedJiraProjects(s, projectId)
  dispatchJiraUpdatedEvents(true)
  s.selectedRemote.value = null; s.newJqlFilter.value = ''
  s.linkFeedback.value = buildJiraLinkFeedback(syncRes)
  return true
}
