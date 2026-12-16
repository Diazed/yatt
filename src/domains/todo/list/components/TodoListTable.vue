<template>
  <AppCard padding="none">
    <div class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-border bg-surface-variant/30 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            <th class="py-2 px-2.5 w-32">
              <button
                type="button"
                class="inline-flex items-center gap-1 hover:text-text-main cursor-pointer"
                @click="toggleSort('status')"
              >
                Status
                <ArrowUpDown class="w-3 h-3" />
              </button>
            </th>
            <th class="py-2 px-2.5">
              <button
                type="button"
                class="inline-flex items-center gap-1 hover:text-text-main cursor-pointer"
                @click="toggleSort('title')"
              >
                Todo
                <ArrowUpDown class="w-3 h-3" />
              </button>
            </th>
            <th class="py-2 px-2.5 whitespace-nowrap">
              Projekt / Tätigkeit
            </th>
            <th class="py-2 px-2.5 w-24 whitespace-nowrap">
              <button
                type="button"
                class="inline-flex items-center gap-1 hover:text-text-main cursor-pointer"
                @click="toggleSort('priority')"
              >
                Priorität
                <ArrowUpDown class="w-3 h-3" />
              </button>
            </th>
            <th class="py-2 px-2.5 w-24 whitespace-nowrap">
              <button
                type="button"
                class="inline-flex items-center gap-1 hover:text-text-main cursor-pointer"
                @click="toggleSort('due_date')"
              >
                Fällig
                <ArrowUpDown class="w-3 h-3" />
              </button>
            </th>
            <th class="hidden lg:table-cell py-2 px-2.5 w-20 whitespace-nowrap">
              Checkliste
            </th>
            <th class="py-2 px-2.5 w-20 whitespace-nowrap">
              <button
                type="button"
                class="inline-flex items-center gap-1 hover:text-text-main cursor-pointer"
                @click="toggleSort('tracked_seconds')"
              >
                Zeit
                <ArrowUpDown class="w-3 h-3" />
              </button>
            </th>
            <th class="py-2 px-2.5 w-28 text-right whitespace-nowrap">
              Aktionen
            </th>
          </tr>
        </thead>

        <tbody class="divide-y divide-border text-sm">
          <TodoListRow
            v-for="todo in visibleTodos"
            :key="todo.id"
            :todo="todo"
            :statuses="statuses"
            @open-todo="$emit('open-todo', todo)"
            @move-todo="(statusId) => $emit('move-todo', todo.id, statusId, 0)"
            @start-timer="$emit('start-timer', todo)"
            @stop-timer="$emit('stop-timer', todo)"
            @complete-todo="$emit('complete-todo', todo)"
            @assign-to-me="$emit('assign-to-me', todo)"
            @mark-read="$emit('mark-read', todo)"
            @delete-todo="confirmRemove(todo)"
          />

          <tr v-if="visibleTodos.length === 0">
            <td
              colspan="8"
              class="py-10 text-center text-sm text-text-muted"
            >
              <template v-if="todos.length > 0">
                <p class="mb-2.5">
                  Alle passenden Todos sind über den Status-Filter ausgeblendet.
                </p>
                <AppButton
                  variant="secondary"
                  size="sm"
                  @click="$emit('show-all-statuses')"
                >
                  Alle Status anzeigen
                </AppButton>
              </template>
              <template v-else>
                Keine passenden Todos gefunden.
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <ConfirmDialog ref="confirmRef" />
  </AppCard>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { ArrowUpDown } from 'lucide-vue-next';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppCard from '../../../../shared/ui/AppCard.vue';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import TodoListRow from './TodoListRow.vue';
import type { TodoDto, TodoStatus } from '../../api';
import { useTodoList } from '../composables/useTodoList';

const props = defineProps<{
  todos: TodoDto[];
  statuses: TodoStatus[];
  hiddenStatusIds: string[];
}>();

const emit = defineEmits<{
  (e: 'open-todo', todo: TodoDto): void;
  (e: 'move-todo', todoId: string, targetStatusId: string, sortOrder: number): void;
  (e: 'start-timer', todo: TodoDto): void;
  (e: 'stop-timer', todo: TodoDto): void;
  (e: 'complete-todo', todo: TodoDto): void;
  (e: 'assign-to-me', todo: TodoDto): void;
  (e: 'mark-read', todo: TodoDto): void;
  (e: 'delete-todo', todoId: string): void;
  (e: 'show-all-statuses'): void;
}>();

const confirmRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);

const { toggleSort, visibleTodos } = useTodoList({
  getTodos: () => props.todos,
  getStatuses: () => props.statuses,
  getHiddenStatusIds: () => props.hiddenStatusIds,
});

const confirmRemove = async (todo: TodoDto) => {
  const ok = await confirmRef.value?.open(`Todo „${todo.title}“ wirklich löschen?`);
  if (ok) {
    emit('delete-todo', todo.id);
  }
};
</script>
