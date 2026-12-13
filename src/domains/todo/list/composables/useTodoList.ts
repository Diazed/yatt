import { ref, computed } from 'vue';
import type { TodoDto, TodoStatus, TodoPriority } from '../../api';

export type TodoSortKey = 'status' | 'title' | 'priority' | 'due_date' | 'tracked_seconds';

const PRIORITY_RANK: Record<TodoPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function useTodoList(options: {
  getTodos: () => TodoDto[];
  getStatuses: () => TodoStatus[];
  getShowDone: () => boolean;
}) {
  const sortKey = ref<TodoSortKey>('status');
  const sortAsc = ref(true);

  const toggleSort = (key: TodoSortKey) => {
    if (sortKey.value === key) {
      sortAsc.value = !sortAsc.value;
    } else {
      sortKey.value = key;
      sortAsc.value = key === 'title' || key === 'due_date' || key === 'status';
    }
  };

  const visibleTodos = computed(() => {
    const showDone = options.getShowDone();
    const list = options.getTodos().filter(
      (todo) => showDone || todo.status_system_role !== 'done'
    );

    const statusOrderMap = new Map<string, number>();
    for (const st of options.getStatuses()) {
      statusOrderMap.set(st.id, st.sort_order);
    }

    const dir = sortAsc.value ? 1 : -1;

    return [...list].sort((a, b) => {
      if (sortKey.value === 'status') {
        const sa = statusOrderMap.get(a.status_id) ?? 999;
        const sb = statusOrderMap.get(b.status_id) ?? 999;
        if (sa !== sb) return (sa - sb) * dir;
        return a.sort_order - b.sort_order;
      }
      if (sortKey.value === 'title') {
        return a.title.localeCompare(b.title) * dir;
      }
      if (sortKey.value === 'priority') {
        const pa = a.priority ? PRIORITY_RANK[a.priority] : 0;
        const pb = b.priority ? PRIORITY_RANK[b.priority] : 0;
        return (pa - pb) * dir;
      }
      if (sortKey.value === 'due_date') {
        const da = a.due_date ?? '9999-99-99';
        const db = b.due_date ?? '9999-99-99';
        return da.localeCompare(db) * dir;
      }
      if (sortKey.value === 'tracked_seconds') {
        return (a.tracked_seconds - b.tracked_seconds) * dir;
      }
      return 0;
    });
  });

  return {
    sortKey,
    sortAsc,
    toggleSort,
    visibleTodos,
  };
}
