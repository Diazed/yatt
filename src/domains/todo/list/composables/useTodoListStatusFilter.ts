import { computed, onMounted, ref, watch, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import { getSettings, setSetting } from '../../../setting/api';
import type { TodoDto, TodoStatus } from '../../api';

const SETTING_KEY = 'todo_list_hidden_status_ids';

const parseHiddenIds = (raw: string): string[] | null => {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return null;
  }
};

const getDoneStatusIds = (statuses: TodoStatus[]): string[] =>
  statuses.filter((s) => s.system_role === 'done').map((s) => s.id);

export function useTodoListStatusFilter(
  statuses: Ref<TodoStatus[]>,
  todos?: Ref<TodoDto[]>
) {
  const hiddenStatusIds = ref<string[]>([]);
  const hasPersisted = ref(false);
  const loaded = ref(false);

  const persist = (nextIds: string[]) => {
    hasPersisted.value = true;
    hiddenStatusIds.value = nextIds;
    void setSetting(SETTING_KEY, JSON.stringify(nextIds))();
  };

  const applyDefaultIfNeeded = () => {
    if (!hasPersisted.value && statuses.value.length > 0) {
      hiddenStatusIds.value = getDoneStatusIds(statuses.value);
    }
  };

  onMounted(async () => {
    const res = await getSettings()();
    loaded.value = true;
    if (E.isRight(res)) {
      const entry = res.right.find((s) => s.key === SETTING_KEY);
      const parsed = entry ? parseHiddenIds(entry.value) : null;
      if (parsed !== null) {
        hasPersisted.value = true;
        hiddenStatusIds.value = parsed;
        return;
      }
    }
    applyDefaultIfNeeded();
  });

  watch(statuses, () => {
    if (loaded.value) applyDefaultIfNeeded();
  });

  const toggleStatus = (id: string) => {
    const exists = hiddenStatusIds.value.includes(id);
    const next = exists
      ? hiddenStatusIds.value.filter((item) => item !== id)
      : [...hiddenStatusIds.value, id];
    persist(next);
  };

  const showAll = () => {
    persist([]);
  };

  const showOnlyOpen = () => {
    persist(getDoneStatusIds(statuses.value));
  };

  const countsByStatus = computed<Record<string, number>>(() => {
    const counts: Record<string, number> = {};
    for (const todo of todos?.value ?? []) {
      counts[todo.status_id] = (counts[todo.status_id] ?? 0) + 1;
    }
    return counts;
  });

  return {
    hiddenStatusIds,
    countsByStatus,
    toggleStatus,
    showAll,
    showOnlyOpen,
  };
}
