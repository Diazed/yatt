import { ref, onMounted, onUnmounted, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  getTodoStatuses,
  getTodos,
  syncAllIntegrations,
  type TodoDto,
  type TodoStatus,
} from '../../api';
import { getGitLabConnections } from '../../../gitlab/api';
import { getJiraConnections } from '../../../jira/api';
import { getProjects, type Project } from '../../../project/api';
import { getAllActivities, type Activity } from '../../../activity/api';
import {
  EVENT_TODOS_UPDATED,
  TODO_SYNC_EVENTS,
  dispatchAppEvents,
  formatAppError,
} from './todoHelpers';

import type { SyncBannerSummary } from '../components/TodosFeedbackBanners.vue';

const INTEGRATION_CONFIG_EVENTS = [
  'gitlab-settings-updated',
  'gitlab-repos-updated',
  'jira-projects-updated',
] as const;

interface BoardSyncRefs {
  statuses: Ref<TodoStatus[]>;
  todos: Ref<TodoDto[]>;
  projects: Ref<Project[]>;
  activities: Ref<Activity[]>;
  loading: Ref<boolean>;
  hasGitLabConfigured: Ref<boolean>;
  syncingGitLab: Ref<boolean>;
  syncSummary: Ref<SyncBannerSummary | null>;
  errorMessage: Ref<string>;
}

const fetchTodosAndStatuses = async (refs: BoardSyncRefs) => {
  const [statusRes, todoRes] = await Promise.all([
    getTodoStatuses()(),
    getTodos(null, true)(),
  ]);
  if (E.isRight(statusRes)) refs.statuses.value = statusRes.right;
  else refs.errorMessage.value = formatAppError(statusRes.left);

  if (E.isRight(todoRes)) refs.todos.value = todoRes.right;
  else refs.errorMessage.value = formatAppError(todoRes.left);
};

const refreshIntegrationsConfigured = async (refs: BoardSyncRefs) => {
  const [glRes, jiraRes] = await Promise.all([
    getGitLabConnections()(),
    getJiraConnections()(),
  ]);
  const hasGl = E.isRight(glRes) && glRes.right.length > 0;
  const hasJira = E.isRight(jiraRes) && jiraRes.right.length > 0;
  refs.hasGitLabConfigured.value = hasGl || hasJira;
};

const fetchInitialBoardData = async (refs: BoardSyncRefs) => {
  refs.loading.value = true;
  refs.errorMessage.value = '';
  const [statusRes, todoRes, projRes, actRes, glRes, jiraRes] = await Promise.all([
    getTodoStatuses()(),
    getTodos(null, true)(),
    getProjects()(),
    getAllActivities()(),
    getGitLabConnections()(),
    getJiraConnections()(),
  ]);
  refs.loading.value = false;

  if (E.isRight(statusRes)) refs.statuses.value = statusRes.right;
  else refs.errorMessage.value = formatAppError(statusRes.left);

  if (E.isRight(todoRes)) refs.todos.value = todoRes.right;
  else refs.errorMessage.value = formatAppError(todoRes.left);

  if (E.isRight(projRes)) refs.projects.value = projRes.right;
  if (E.isRight(actRes)) refs.activities.value = actRes.right;

  const hasGl = E.isRight(glRes) && glRes.right.length > 0;
  const hasJira = E.isRight(jiraRes) && jiraRes.right.length > 0;
  refs.hasGitLabConfigured.value = hasGl || hasJira;
};

const runIntegrationsSync = async (refs: BoardSyncRefs) => {
  refs.syncingGitLab.value = true;
  refs.syncSummary.value = null;
  refs.errorMessage.value = '';
  const res = await syncAllIntegrations()();
  refs.syncingGitLab.value = false;

  if (E.isLeft(res)) {
    refs.errorMessage.value = formatAppError(res.left);
    return;
  }
  const s = res.right;
  if (s.synced_repos === 0 && s.errors.length === 0) {
    refs.syncSummary.value = {
      syncedRepos: 0,
      created: 0,
      updated: 0,
      closed: 0,
      reopened: 0,
      emptyNotice: 'Keine GitLab-Repos oder Jira-Projekte verknüpft – bitte in der Projektverwaltung verknüpfen.',
    };
    return;
  }
  refs.syncSummary.value = {
    syncedRepos: s.synced_repos,
    created: s.created_todos,
    updated: s.updated_todos,
    closed: s.closed_todos,
    reopened: s.reopened_todos,
  };
  if (s.errors.length > 0) {
    refs.errorMessage.value = s.errors.join(' | ');
  }
  await fetchTodosAndStatuses(refs);
  dispatchAppEvents([EVENT_TODOS_UPDATED]);
};

export function useTodoSync() {
  const refs: BoardSyncRefs = {
    statuses: ref<TodoStatus[]>([]),
    todos: ref<TodoDto[]>([]),
    projects: ref<Project[]>([]),
    activities: ref<Activity[]>([]),
    loading: ref(false),
    hasGitLabConfigured: ref(false),
    syncingGitLab: ref(false),
    syncSummary: ref<SyncBannerSummary | null>(null),
    errorMessage: ref(''),
  };

  const reloadTodos = () => fetchTodosAndStatuses(refs);
  const handleGlobalSync = () => void reloadTodos();
  const handleConfigSync = () => void refreshIntegrationsConfigured(refs);

  onMounted(() => {
    void fetchInitialBoardData(refs);
    for (const ev of TODO_SYNC_EVENTS) window.addEventListener(ev, handleGlobalSync);
    for (const ev of INTEGRATION_CONFIG_EVENTS) window.addEventListener(ev, handleConfigSync);
  });

  onUnmounted(() => {
    for (const ev of TODO_SYNC_EVENTS) window.removeEventListener(ev, handleGlobalSync);
    for (const ev of INTEGRATION_CONFIG_EVENTS) window.removeEventListener(ev, handleConfigSync);
  });

  return {
    ...refs,
    reloadTodos,
    syncGitLab: () => runIntegrationsSync(refs),
  };
}
