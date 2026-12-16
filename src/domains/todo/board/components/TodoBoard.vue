<template>
  <div
    ref="boardEl"
    class="flex-1 min-h-0 h-full flex gap-4 overflow-x-auto overflow-y-hidden pb-2 items-stretch"
  >
    <TodoBoardColumn
      v-for="(status, colIndex) in columnDrag.displayStatuses.value"
      :key="status.id"
      :status="status"
      :all-statuses="statuses"
      :todos="todosByStatus(status.id)"
      :is-first="colIndex === 0"
      :is-last="colIndex === columnDrag.displayStatuses.value.length - 1"
      :editing-columns="editingColumns"
      :mapping-options="mappingOptions"
      :dragged-todo-id="cardDrag.draggedTodo.value?.id ?? null"
      :drop-index="
        cardDrag.dropTarget.value?.statusId === status.id
          ? cardDrag.dropTarget.value.index
          : null
      "
      :placeholder-height="cardDrag.overlay.height"
      :is-column-dragged="columnDrag.draggedStatus.value?.id === status.id"
      :register-column-el="registerColumnEl"
      :register-scroll-el="registerScrollEl"
      @open-todo="$emit('open-todo', $event)"
      @move-todo="(todoId, targetStatusId, sortOrder) => $emit('move-todo', todoId, targetStatusId, sortOrder)"
      @start-timer="$emit('start-timer', $event)"
      @stop-timer="$emit('stop-timer', $event)"
      @complete-todo="$emit('complete-todo', $event)"
      @assign-to-me="$emit('assign-to-me', $event)"
      @mark-read="$emit('mark-read', $event)"
      @delete-todo="confirmRemove"
      @move-column="(id, dir) => $emit('move-column', id, dir)"
      @delete-column="$emit('delete-column', $event)"
      @open-column-config="configStatus = $event"
      @card-pointer-down="cardDrag.startCardDrag"
      @column-pointer-down="columnDrag.startColumnDrag"
    />

    <!-- Add Column Box (only in Edit Mode) -->
    <AddStatusColumnBox
      v-if="editingColumns"
      @create-column="(name, color) => $emit('create-column', name, color)"
    />

    <!-- Floating Card Drag Overlay -->
    <Teleport to="body">
      <div
        v-if="cardDrag.draggedTodo.value"
        class="fixed top-0 left-0 z-50 pointer-events-none will-change-transform"
        :style="cardOverlayStyle"
      >
        <div class="rotate-[1.5deg] scale-[1.02]">
          <TodoCard
            :todo="cardDrag.draggedTodo.value"
            is-overlay
          />
        </div>
      </div>
    </Teleport>

    <!-- Floating Column Drag Overlay -->
    <Teleport to="body">
      <div
        v-if="columnDrag.draggedStatus.value"
        class="fixed top-0 left-0 z-50 pointer-events-none will-change-transform"
        :style="columnOverlayStyle"
      >
        <div class="h-full rounded-xl border-2 border-primary bg-surface/95 shadow-2xl opacity-95 rotate-[0.8deg] flex flex-col overflow-hidden">
          <div class="px-3 py-2.5 border-b border-border bg-surface-variant/40 flex items-center gap-2 shrink-0">
            <span
              class="w-2.5 h-2.5 rounded-full shrink-0"
              :style="{ backgroundColor: columnDrag.draggedStatus.value.color || '#64748b' }"
            />
            <span class="text-xs font-bold uppercase tracking-wide text-text-main truncate">
              {{ columnDrag.draggedStatus.value.name }}
            </span>
            <span class="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-surface border border-border text-text-muted shrink-0">
              {{ todosByStatus(columnDrag.draggedStatus.value.id).length }}
            </span>
          </div>
          <div class="p-2.5 space-y-2.5 overflow-hidden flex-1">
            <TodoCard
              v-for="todo in todosByStatus(columnDrag.draggedStatus.value.id).slice(0, 4)"
              :key="todo.id"
              :todo="todo"
              is-overlay
            />
          </div>
        </div>
      </div>
    </Teleport>

    <ConfirmDialog ref="confirmRef" />
    <StatusColumnConfigDialog
      :open="Boolean(configStatus)"
      :status="configStatus"
      :mapping-options="mappingOptions"
      @update:open="(v) => { if (!v) configStatus = null; }"
      @save="handleConfigSave"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, toRef } from 'vue';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import TodoBoardColumn from './TodoBoardColumn.vue';
import StatusColumnConfigDialog, { type ColumnConfigSavePayload } from './StatusColumnConfigDialog.vue';
import TodoCard from './TodoCard.vue';
import AddStatusColumnBox from './AddStatusColumnBox.vue';
import { useBoardCardDrag } from '../composables/useBoardCardDrag';
import { useBoardColumnDrag } from '../composables/useBoardColumnDrag';
import type { ColumnMappingOptions } from '../composables/externalTodoHelpers';
import type { TodoDto, TodoStatus } from '../../api';

const props = withDefaults(
  defineProps<{
    statuses: TodoStatus[];
    todos: TodoDto[];
    editingColumns?: boolean;
    mappingOptions?: ColumnMappingOptions;
  }>(),
  {
    editingColumns: false,
    mappingOptions: () => ({ gitlabLabels: [], jiraStatuses: [] }),
  }
);

const emit = defineEmits<{
  (e: 'open-todo', todo: TodoDto): void;
  (e: 'move-todo', todoId: string, targetStatusId: string, sortOrder: number): void;
  (e: 'start-timer', todo: TodoDto): void;
  (e: 'stop-timer', todo: TodoDto): void;
  (e: 'complete-todo', todo: TodoDto): void;
  (e: 'assign-to-me', todo: TodoDto): void;
  (e: 'mark-read', todo: TodoDto): void;
  (e: 'delete-todo', todoId: string): void;
  (e: 'create-column', name: string, color: string | null): void;
  (e: 'update-column-config', payload: ColumnConfigSavePayload): void;
  (e: 'move-column', statusId: string, direction: 'left' | 'right'): void;
  (e: 'reorder-column', sourceStatusId: string, targetStatusId: string): void;
  (e: 'delete-column', statusId: string): void;
}>();

const boardEl = ref<HTMLElement | null>(null);
const confirmRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const configStatus = ref<TodoStatus | null>(null);
const handleConfigSave = (payload: ColumnConfigSavePayload) => {
  emit('update-column-config', payload);
  configStatus.value = null;
};
const columnEls = new Map<string, HTMLElement>();

const confirmRemove = async (todo: TodoDto) => {
  const ok = await confirmRef.value?.open(`Todo „${todo.title}“ wirklich löschen?`);
  if (ok) emit('delete-todo', todo.id);
};
const columnScrollEls = new Map<string, HTMLElement>();

const registerColumnEl = (statusId: string, el: HTMLElement | null) => {
  if (el) columnEls.set(statusId, el);
  else columnEls.delete(statusId);
};

const registerScrollEl = (statusId: string, el: HTMLElement | null) => {
  if (el) columnScrollEls.set(statusId, el);
  else columnScrollEls.delete(statusId);
};

const groupedTodos = computed(() => {
  const map = new Map<string, TodoDto[]>(props.statuses.map((st) => [st.id, []]));
  for (const todo of props.todos) map.get(todo.status_id)?.push(todo);
  for (const list of map.values()) list.sort((a, b) => a.sort_order - b.sort_order);
  return map;
});

const todosByStatus = (statusId: string): TodoDto[] => groupedTodos.value.get(statusId) ?? [];

const cardDrag = useBoardCardDrag({
  boardEl,
  columnEls,
  columnScrollEls,
  getTodosByStatus: todosByStatus,
  onCommit: (todoId, targetStatusId, sortOrder) => {
    emit('move-todo', todoId, targetStatusId, sortOrder);
  },
});

const columnDrag = useBoardColumnDrag({
  boardEl,
  statuses: toRef(props, 'statuses'),
  enabled: toRef(props, 'editingColumns'),
  columnEls,
  onCommit: (sourceStatusId, targetStatusId) => {
    emit('reorder-column', sourceStatusId, targetStatusId);
  },
});

const cardOverlayStyle = computed(() => ({
  width: `${cardDrag.overlay.width}px`,
  transform: `translate3d(${cardDrag.overlay.x}px, ${cardDrag.overlay.y}px, 0)`,
}));

const columnOverlayStyle = computed(() => ({
  width: `${columnDrag.overlay.width}px`,
  height: `${columnDrag.overlay.height}px`,
  transform: `translate3d(${columnDrag.overlay.x}px, ${columnDrag.overlay.y}px, 0)`,
}));
</script>
