import type { TodoDto, TodoStatus } from '../../api';

export const isGitLabTodo = (todo: TodoDto): boolean =>
  todo.gitlab_issue_id !== null && todo.gitlab_iid !== null;

export const isGitLabMr = (todo: TodoDto): boolean =>
  isGitLabTodo(todo) && todo.gitlab_item_type === 'merge_request';

export const isJiraTodo = (todo: TodoDto): boolean =>
  todo.jira_issue_id !== null && todo.jira_issue_key !== null;

export const isExternalTodo = (todo: TodoDto): boolean =>
  isGitLabTodo(todo) || isJiraTodo(todo);

export const isOpenExternally = (todo: TodoDto): boolean => {
  if (isGitLabTodo(todo)) return todo.gitlab_state === 'opened';
  if (isJiraTodo(todo)) return todo.jira_status_category !== 'done';
  return false;
};

export const getExternalKey = (todo: TodoDto): string => {
  if (isGitLabMr(todo)) return `!${todo.gitlab_iid}`;
  if (isGitLabTodo(todo)) return `#${todo.gitlab_iid}`;
  if (isJiraTodo(todo)) return todo.jira_issue_key ?? '';
  return '';
};

export const getExternalFullKey = (todo: TodoDto): string => {
  const key = getExternalKey(todo);
  if (isGitLabTodo(todo)) return todo.gitlab_repo_path ? `${todo.gitlab_repo_path}${key}` : key;
  if (isJiraTodo(todo)) return todo.jira_issue_key ?? '';
  return '';
};

export const getExternalUrl = (todo: TodoDto): string | null =>
  todo.gitlab_url || todo.jira_url || null;

export const getExternalProviderName = (todo: TodoDto): string => {
  if (isGitLabMr(todo)) return 'GitLab MR';
  if (isGitLabTodo(todo)) return 'GitLab';
  if (isJiraTodo(todo)) return 'Jira';
  return '';
};

export const getExternalLabels = (todo: TodoDto): string[] => [
  ...todo.gitlab_labels,
  ...todo.jira_labels,
];

export const getExternalKeyBadgeClass = (todo: TodoDto): string => {
  if (isGitLabMr(todo)) return 'bg-purple-500/15 text-purple-600 dark:text-purple-400';
  if (isJiraTodo(todo)) return 'bg-blue-500/15 text-blue-600 dark:text-blue-400';
  return 'bg-orange-500/15 text-orange-600 dark:text-orange-400';
};

export const isWaitingForOthers = (todo: TodoDto): boolean =>
  isExternalTodo(todo) &&
  !todo.external_assigned_to_me &&
  todo.status_system_role !== 'done';

export const formatExternalDate = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
};

export interface ColumnMappingOptions {
  gitlabLabels: string[];
  jiraStatuses: string[];
  hasGitLab?: boolean;
  hasJira?: boolean;
  loading?: boolean;
}

const collectUniqueSorted = (values: Iterable<string>): string[] => {
  const seen = new Map<string, string>();
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }
  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
};

export const collectBoardMappingOptions = (
  todos: TodoDto[],
  statuses: TodoStatus[],
  remote?: { gitlabLabels: string[]; jiraStatuses: string[]; hasGitLab?: boolean; hasJira?: boolean },
  loading = false
): ColumnMappingOptions => {
  const gitlabLabels: string[] = [...(remote?.gitlabLabels ?? [])];
  const jiraStatuses: string[] = [...(remote?.jiraStatuses ?? [])];

  for (const todo of todos) {
    gitlabLabels.push(...todo.gitlab_labels);
    if (todo.jira_state) jiraStatuses.push(todo.jira_state);
  }
  for (const status of statuses) {
    gitlabLabels.push(...status.gitlab_labels);
    jiraStatuses.push(...status.jira_statuses);
  }

  return {
    gitlabLabels: collectUniqueSorted(gitlabLabels),
    jiraStatuses: collectUniqueSorted(jiraStatuses),
    hasGitLab: remote?.hasGitLab ?? false,
    hasJira: remote?.hasJira ?? false,
    loading,
  };
};
