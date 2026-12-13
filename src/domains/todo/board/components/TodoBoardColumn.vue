<template>
  <div
    :ref="(el) => registerColumnEl(status.id, el as HTMLElement | null)"
    :class="[
      'flex-1 min-w-[260px] h-full min-h-0 rounded-xl border bg-surface-variant/20 flex flex-col transition-all duration-150',
      editingColumns ? 'cursor-grab active:cursor-grabbing' : '',
      columnStateClass,
    ]"
    @pointerdown="onColumnPointerDown"
  >
    <StatusColumnHeader
      :status="status"
      :count="todos.length"
      :is-first="isFirst"
      :is-last="isLast"
      :edit-mode="editingColumns"
      :mapping-options="mappingOptions"
      @rename="(payload) => $emit('rename-column', status.id, payload)"
      @move="(dir) => $emit('move-column', status.id, dir)"
      @delete="$emit('delete-column', status.id)"
    />

    <!-- Cards Container -->
    <div
      :ref="(el) => registerScrollEl(status.id, el as HTMLElement | null)"
      class="p-2.5 overflow-y-auto overflow-x-hidden flex-1 min-h-0"
    >
      <TransitionGroup
        name="todo-list"
        tag="div"
        class="space-y-2.5"
      >
        <div
          v-for="item in visibleItems"
          :key="item.key"
          :data-todo-card-id="item.kind === 'card' ? item.todo.id : undefined"
        >
          <div
            v-if="item.kind === 'placeholder'"
            class="rounded-lg border-2 border-dashed border-primary/50 bg-primary/10 transition-all duration-150"
            :style="{ height: `${Math.max(placeholderHeight, 56)}px` }"
          />
          <AppContextMenu
            v-else
            :items="getTodoMenuItems(item.todo)"
            :disabled="editingColumns"
          >
            <div @pointerdown="onCardPointerDown(item.todo, $event)">
              <TodoCard
                :todo="item.todo"
                :draggable-cursor="!editingColumns"
                @open="$emit('open-todo', item.todo)"
                @start-timer="$emit('start-timer', item.todo)"
                @stop-timer="$emit('stop-timer', item.todo)"
                @complete="$emit('complete-todo', item.todo)"
              />
            </div>
          </AppContextMenu>
        </div>
      </TransitionGroup>

      <div
        v-if="visibleItems.length === 0"
        class="py-8 text-center text-xs text-text-muted border border-dashed border-border/70 rounded-lg"
      >
        Keine Todos
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppContextMenu from '../../../../shared/ui/AppContextMenu.vue';
import StatusColumnHeader from './StatusColumnHeader.vue';
import type { ColumnEditPayload } from './StatusColumnEditForm.vue';
import TodoCard from './TodoCard.vue';
import { buildTodoMenuItems } from '../../composables/buildTodoMenuItems';
import type { ColumnMappingOptions } from '../composables/externalTodoHelpers';
import type { TodoDto, TodoStatus } from '../../api';

type ColumnItem =
  | { kind: 'card'; todo: TodoDto; key: string }
  | { kind: 'placeholder'; key: string };

const props = defineProps<{
  status: TodoStatus;
  allStatuses: TodoStatus[];
  todos: TodoDto[];
  isFirst: boolean;
  isLast: boolean;
  editingColumns: boolean;
  mappingOptions?: ColumnMappingOptions;
  draggedTodoId: string | null;
  dropIndex: number | null;
  placeholderHeight: number;
  isColumnDragged: boolean;
  registerColumnEl: (statusId: string, el: HTMLElement | null) => void;
  registerScrollEl: (statusId: string, el: HTMLElement | null) => void;
}>();

const emit = defineEmits<{
  (e: 'open-todo', todo: TodoDto): void;
  (e: 'move-todo', todoId: string, targetStatusId: string, sortOrder: number): void;
  (e: 'start-timer', todo: TodoDto): void;
  (e: 'stop-timer', todo: TodoDto): void;
  (e: 'complete-todo', todo: TodoDto): void;
  (e: 'assign-to-me', todo: TodoDto): void;
  (e: 'delete-todo', todo: TodoDto): void;
  (e: 'rename-column', statusId: string, payload: ColumnEditPayload): void;
  (e: 'move-column', statusId: string, direction: 'left' | 'right'): void;
  (e: 'delete-column', statusId: string): void;
  (e: 'card-pointer-down', todo: TodoDto, event: PointerEvent): void;
  (e: 'column-pointer-down', status: TodoStatus, event: PointerEvent): void;
}>();

const columnStateClass = computed(() => {
  if (props.isColumnDragged) {
    return 'opacity-35 border-dashed border-primary/70 bg-primary/5';
  }
  if (props.dropIndex !== null) {
    return 'border-primary/70 ring-2 ring-primary/25 bg-primary/[0.04]';
  }
  if (props.editingColumns) {
    return 'border-dashed border-primary/40';
  }
  return 'border-border';
});

const visibleItems = computed<ColumnItem[]>(() => {
  const items: ColumnItem[] = props.todos
    .filter((todo) => todo.id !== props.draggedTodoId)
    .map((todo) => ({ kind: 'card', todo, key: todo.id }));

  if (props.dropIndex !== null) {
    const clamped = Math.min(Math.max(0, props.dropIndex), items.length);
    items.splice(clamped, 0, { kind: 'placeholder', key: '__drop-placeholder__' });
  }

  return items;
});

const getTodoMenuItems = (todo: TodoDto) =>
  buildTodoMenuItems(todo, props.allStatuses, {
    onOpen: () => emit('open-todo', todo),
    onStartTimer: () => emit('start-timer', todo),
    onStopTimer: () => emit('stop-timer', todo),
    onComplete: () => emit('complete-todo', todo),
    onMoveToStatus: (statusId) => emit('move-todo', todo.id, statusId, 0),
    onAssignToMe: () => emit('assign-to-me', todo),
    onDelete: () => emit('delete-todo', todo),
  });

const onCardPointerDown = (todo: TodoDto, event: PointerEvent) => {
  if (props.editingColumns) return;
  emit('card-pointer-down', todo, event);
};

const onColumnPointerDown = (event: PointerEvent) => {
  if (!props.editingColumns) return;
  emit('column-pointer-down', props.status, event);
};
</script>
