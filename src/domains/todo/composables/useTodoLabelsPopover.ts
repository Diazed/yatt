import { computed, ref, watch, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import { getTags, type Tag } from '../../tag/api';
import {
  getTodoExternalLabelOptions,
  updateTodoExternalLabels,
  updateTodoTags,
  type TodoDto,
} from '../api';
import {
  getExternalLabels,
  isExternalTodo,
  isJiraTodo,
} from '../board/composables/externalTodoHelpers';
import { EVENT_TODOS_UPDATED, dispatchAppEvents } from '../board/composables/todoHelpers';

const mergeUniqueLabels = (existing: string[], extra: string[]): string[] => {
  const seen = new Map<string, string>();
  for (const raw of [...existing, ...extra]) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) seen.set(key, trimmed);
  }
  return Array.from(seen.values()).sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' })
  );
};

interface PopoverRefs {
  todoRef: Ref<TodoDto>;
  query: Ref<string>;
  saving: Ref<boolean>;
  errorMessage: Ref<string>;
  allTags: Ref<Tag[]>;
  externalOptions: Ref<string[]>;
  selectedTagIds: Ref<string[]>;
  selectedExtLabels: Ref<string[]>;
  isExternal: Ref<boolean>;
  onUpdated: (todo: TodoDto) => void;
}

function createPopoverFilters(refs: PopoverRefs) {
  const normalizedQuery = computed(() => refs.query.value.trim().toLowerCase());
  const filteredExternalLabels = computed(() => {
    const pool = mergeUniqueLabels(refs.selectedExtLabels.value, refs.externalOptions.value);
    return normalizedQuery.value
      ? pool.filter((l) => l.toLowerCase().includes(normalizedQuery.value))
      : pool;
  });
  const filteredTags = computed(() =>
    normalizedQuery.value
      ? refs.allTags.value.filter((t) => t.name.toLowerCase().includes(normalizedQuery.value))
      : refs.allTags.value
  );
  const canCreateCustomExternal = computed(() => {
    const trimmed = refs.query.value.trim();
    if (!refs.isExternal.value || !trimmed) return false;
    const pool = mergeUniqueLabels(refs.selectedExtLabels.value, refs.externalOptions.value);
    return !pool.some((l) => l.toLowerCase() === trimmed.toLowerCase());
  });
  return { filteredExternalLabels, filteredTags, canCreateCustomExternal };
}

function createPopoverMutations(refs: PopoverRefs, canCreateCustomExternal: Ref<boolean>) {
  const commitExternalLabels = async (nextLabels: string[]) => {
    const prev = refs.selectedExtLabels.value;
    refs.selectedExtLabels.value = nextLabels;
    refs.saving.value = true;
    refs.errorMessage.value = '';
    const res = await updateTodoExternalLabels(refs.todoRef.value.id, nextLabels)();
    refs.saving.value = false;
    if (E.isLeft(res)) {
      refs.selectedExtLabels.value = prev;
      refs.errorMessage.value = res.left.code || 'Labels konnten nicht gespeichert werden';
      return;
    }
    refs.externalOptions.value = mergeUniqueLabels(refs.externalOptions.value, nextLabels);
    refs.onUpdated(res.right);
    dispatchAppEvents([EVENT_TODOS_UPDATED]);
  };

  const toggleExternalLabel = (label: string) => {
    if (refs.saving.value) return;
    const exists = refs.selectedExtLabels.value.includes(label);
    const next = exists
      ? refs.selectedExtLabels.value.filter((l) => l !== label)
      : [...refs.selectedExtLabels.value, label];
    void commitExternalLabels(next);
  };

  const addCustomExternalLabel = () => {
    const trimmed = refs.query.value.trim();
    if (!trimmed || !canCreateCustomExternal.value || refs.saving.value) return;
    refs.query.value = '';
    void commitExternalLabels([...refs.selectedExtLabels.value, trimmed]);
  };

  const toggleTag = async (tagId: string) => {
    if (refs.saving.value) return;
    const prev = refs.selectedTagIds.value;
    const next = prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId];
    refs.selectedTagIds.value = next;
    refs.saving.value = true;
    refs.errorMessage.value = '';
    const res = await updateTodoTags(refs.todoRef.value.id, next)();
    refs.saving.value = false;
    if (E.isLeft(res)) {
      refs.selectedTagIds.value = prev;
      refs.errorMessage.value = res.left.code || 'Tags konnten nicht gespeichert werden';
      return;
    }
    refs.onUpdated(res.right);
    dispatchAppEvents([EVENT_TODOS_UPDATED]);
  };

  return { toggleExternalLabel, addCustomExternalLabel, toggleTag };
}

export function useTodoLabelsPopover(todoRef: Ref<TodoDto>, onUpdated: (todo: TodoDto) => void) {
  const open = ref(false);
  const loading = ref(false);
  const refs: PopoverRefs = {
    todoRef,
    query: ref(''),
    saving: ref(false),
    errorMessage: ref(''),
    allTags: ref<Tag[]>([]),
    externalOptions: ref<string[]>([]),
    selectedTagIds: ref<string[]>(todoRef.value.tags.map((t) => t.id)),
    selectedExtLabels: ref<string[]>(getExternalLabels(todoRef.value)),
    isExternal: computed(() => isExternalTodo(todoRef.value)),
    onUpdated,
  };
  const externalSectionTitle = computed(() => (isJiraTodo(todoRef.value) ? 'Jira-Labels' : 'GitLab-Labels'));

  watch(todoRef, (next) => {
    refs.selectedTagIds.value = next.tags.map((t) => t.id);
    refs.selectedExtLabels.value = getExternalLabels(next);
  }, { deep: true });

  const loadOptions = async () => {
    loading.value = true;
    refs.errorMessage.value = '';
    const extPromise = refs.isExternal.value ? getTodoExternalLabelOptions(todoRef.value.id)() : Promise.resolve(null);
    const [tagsRes, extRes] = await Promise.all([getTags()(), extPromise]);
    loading.value = false;
    if (E.isRight(tagsRes)) refs.allTags.value = tagsRes.right;
    refs.externalOptions.value = mergeUniqueLabels(refs.selectedExtLabels.value, extRes && E.isRight(extRes) ? extRes.right : []);
  };

  watch(open, (isOpen) => {
    if (isOpen) void loadOptions();
    else { refs.query.value = ''; refs.errorMessage.value = ''; }
  });

  const filters = createPopoverFilters(refs);
  const mutations = createPopoverMutations(refs, filters.canCreateCustomExternal);
  return { open, loading, externalSectionTitle, ...refs, ...filters, ...mutations };
}
