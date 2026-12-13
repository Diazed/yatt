<template>
  <div>
    <!-- Header -->
    <div class="h-9 mb-2.5 border-b border-border flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <template v-if="activity">
          <AppTooltip text="Zurück">
            <button
              type="button"
              aria-label="Zurück"
              class="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-md text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer shrink-0"
              @click="$emit('back')"
            >
              <ArrowLeft class="w-4 h-4" />
            </button>
          </AppTooltip>
          <span class="text-border">|</span>
          <span
            v-if="activity.color"
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: activity.color }"
          />
          <h2 class="text-sm font-semibold text-text-main truncate">
            {{ activity.name }}
          </h2>
        </template>
        <template v-else>
          <CheckSquare class="w-4 h-4 text-primary shrink-0" />
          <h2 class="text-sm font-semibold text-text-main">
            Aktive &amp; Offene Todos
          </h2>
        </template>

        <span class="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-surface-variant border border-border text-text-muted shrink-0">
          {{ todos.length }}
        </span>

        <span
          v-if="completedTodayCount > 0"
          :class="[
            'inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-success/10 border border-success/25 text-success shrink-0',
            bumpingCompleted && 'todo-badge-bump-success',
          ]"
        >
          <Check class="w-3 h-3" />
          {{ completedTodayCount }} heute erledigt
        </span>
      </div>

      <div class="flex items-center gap-2">
        <AppButton
          v-if="activity"
          variant="secondary"
          size="sm"
          @click="$emit('start-activity', activity)"
        >
          <Play class="w-3.5 h-3.5 mr-1" />
          Ohne Todo starten
        </AppButton>

        <AppButton
          variant="secondary"
          size="sm"
          @click="$emit('create')"
        >
          <Plus class="w-3.5 h-3.5 mr-1" />
          Todo
        </AppButton>

        <router-link
          v-if="!activity"
          to="/todos"
          class="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 px-2 py-1"
        >
          Alle Todos öffnen
          <ArrowRight class="w-3.5 h-3.5" />
        </router-link>
      </div>
    </div>

    <!-- Error -->
    <div
      v-if="errorMessage"
      class="mb-2 px-3 py-1.5 rounded bg-danger/10 text-xs text-danger"
    >
      {{ errorMessage }}
    </div>

    <!-- Loading -->
    <div
      v-if="loading && todos.length === 0"
      class="py-6 text-center text-xs text-text-muted"
    >
      Todos werden geladen...
    </div>

    <!-- Empty -->
    <div
      v-else-if="todos.length === 0"
      class="py-7 text-center"
    >
      <div
        v-if="completedTodayCount > 0"
        class="inline-flex flex-col items-center gap-2"
      >
        <div class="w-9 h-9 rounded-full bg-success/15 border border-success/30 text-success flex items-center justify-center todo-check-pop">
          <CheckCircle2 class="w-5 h-5" />
        </div>
        <div class="space-y-0.5">
          <p class="text-sm font-medium text-text-main">
            Alles erledigt!
          </p>
          <p class="text-xs text-text-muted">
            Du hast heute bereits {{ completedTodayCount }}
            {{ completedTodayCount === 1 ? 'Aufgabe' : 'Aufgaben' }} abgeschlossen.
          </p>
        </div>
      </div>

      <p
        v-else
        class="text-xs text-text-muted"
      >
        <template v-if="activity">
          Keine offenen Todos für diese Tätigkeit vorhanden.
        </template>
        <template v-else>
          Keine offenen Todos vorhanden. Erstelle dein erstes Todo über „+ Todo“!
        </template>
      </p>
    </div>

    <!-- List -->
    <TransitionGroup
      v-else
      name="todo-list"
      tag="div"
      class="divide-y divide-border/70 max-h-80 overflow-y-auto pr-1"
    >
      <DashboardTodoItem
        v-for="todo in todos"
        :key="todo.id"
        :todo="todo"
        :statuses="statuses"
        @open="$emit('open', $event)"
        @complete="$emit('complete', $event)"
        @move-todo="(t, statusId) => $emit('move-todo', t, statusId)"
        @assign-to-me="$emit('assign-to-me', $event)"
        @delete="confirmRemove"
        @start-timer="$emit('start-timer', $event)"
        @stop-timer="$emit('stop-timer')"
        @click-active="$emit('click-active')"
      />
    </TransitionGroup>

    <ConfirmDialog ref="confirmRef" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { Check, CheckCircle2, CheckSquare, Plus, ArrowRight, ArrowLeft, Play } from 'lucide-vue-next';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import DashboardTodoItem from './DashboardTodoItem.vue';
import type { TodoDto, TodoStatus } from '../../api';
import type { Activity } from '../../../activity/api';

const props = withDefaults(
  defineProps<{
    todos: TodoDto[]; statuses?: TodoStatus[]; completedTodayCount?: number;
    loading: boolean; errorMessage: string; activity?: Activity | null;
  }>(),
  { statuses: () => [], completedTodayCount: 0, activity: null }
);

const bumpingCompleted = ref(false);
let bumpTimer: ReturnType<typeof setTimeout> | null = null;

watch(() => props.completedTodayCount, (next, prev) => {
  if (next > prev) {
    bumpingCompleted.value = true;
    if (bumpTimer) clearTimeout(bumpTimer);
    bumpTimer = setTimeout(() => { bumpingCompleted.value = false; }, 620);
  }
});

onBeforeUnmount(() => { if (bumpTimer) clearTimeout(bumpTimer); });

const emit = defineEmits<{
  (e: 'open', todo: TodoDto): void; (e: 'complete', todo: TodoDto): void;
  (e: 'move-todo', todo: TodoDto, targetStatusId: string): void; (e: 'assign-to-me', todo: TodoDto): void; (e: 'delete', todoId: string): void;
  (e: 'start-timer', todo: TodoDto): void; (e: 'stop-timer'): void;
  (e: 'click-active'): void; (e: 'create'): void;
  (e: 'back'): void; (e: 'start-activity', activity: Activity): void;
}>();

const confirmRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const confirmRemove = async (todo: TodoDto) => {
  const ok = await confirmRef.value?.open(`Todo „${todo.title}“ wirklich löschen?`);
  if (ok) emit('delete', todo.id);
};
</script>
