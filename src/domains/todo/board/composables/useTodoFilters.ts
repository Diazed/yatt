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
  const iidMatch = todo.gitlab_iid !== null && `#${todo.gitlab_iid}`.includes(q);
  const titleMatch = todo.title.toLowerCase().includes(q);
  const projectMatch = (todo.project_name ?? '').toLowerCase().includes(q);
  const activityMatch = (todo.activity_name ?? '').toLowerCase().includes(q);
  const labelMatch = todo.gitlab_labels.some((l) => l.toLowerCase().includes(q));
  const tagMatch = todo.tags.some((t) => t.name.toLowerCase().includes(q));
  return iidMatch || titleMatch || projectMatch || activityMatch || labelMatch || tagMatch;
};

export function useTodoFilters(todos: Ref<TodoDto[]>) {
  const searchQuery = ref('');
  const projectFilter = ref<string>('all');
  const priorityFilter = ref<TodoPriorityFilter>('all');
  const showDone = ref(true);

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
    showDone,
    filteredTodos,
  };
}
