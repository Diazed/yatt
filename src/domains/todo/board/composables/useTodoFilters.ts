import { ref, computed, type Ref } from 'vue';
import type { TodoDto, TodoPriority } from '../../api';

export type TodoPriorityFilter = 'all' | 'none' | TodoPriority;

const matchesProjectFilter = (todo: TodoDto, projectFilter: string): boolean => {
  if (projectFilter === 'inbox') return todo.project_id === null;
  if (projectFilter !== 'all') return todo.project_id === projectFilter;
  return true;
};

const matchesPriorityFilter = (todo: TodoDto, priorityFilter: TodoPriorityFilter): boolean => {
  if (priorityFilter === 'none') return todo.priority === null;
  if (priorityFilter !== 'all') return todo.priority === priorityFilter;
  return true;
};

const matchesSearchQuery = (todo: TodoDto, q: string): boolean => {
  if (!q) return true;
  const haystacks = [
    todo.gitlab_iid !== null ? `#${todo.gitlab_iid}` : '',
    todo.jira_issue_key ?? '',
    todo.title,
    todo.project_name ?? '',
    todo.activity_name ?? '',
    ...todo.gitlab_labels,
    ...todo.jira_labels,
    ...todo.tags.map((t) => t.name),
  ];
  return haystacks.some((value) => value.toLowerCase().includes(q));
};

export function useTodoFilters(todos: Ref<TodoDto[]>) {
  const searchQuery = ref('');
  const projectFilter = ref<string>('all');
  const priorityFilter = ref<TodoPriorityFilter>('all');

  const filteredTodos = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return todos.value.filter(
      (todo) =>
        matchesProjectFilter(todo, projectFilter.value) &&
        matchesPriorityFilter(todo, priorityFilter.value) &&
        matchesSearchQuery(todo, q)
    );
  });

  return {
    searchQuery,
    projectFilter,
    priorityFilter,
    filteredTodos,
  };
}
