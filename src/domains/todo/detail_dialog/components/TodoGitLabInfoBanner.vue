<template>
  <div
    :class="[
      'px-3 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2',
      todo.gitlab_confidential
        ? 'bg-amber-500/10 border-amber-500/40'
        : 'bg-surface-variant/40 border-border',
    ]"
  >
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <ExternalKeyCopyBadge
        :todo="todo"
        show-full-key
      />
      <span
        v-if="todo.gitlab_confidential"
        data-testid="gitlab-confidential-badge"
        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400"
      >
        <Lock class="w-3 h-3" />
        Vertraulich
      </span>
      <span
        v-if="scopeLabel"
        class="text-text-muted font-mono"
      >
        {{ scopeLabel }}
      </span>
      <TodoJiraStatusPopover
        v-if="isJira && externalState"
        :todo-id="todo.id"
        :state="externalState"
        @updated="emit('todo-updated', $event)"
      />
      <span
        v-else-if="externalState"
        class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface border border-border text-text-main"
      >
        {{ externalState }}
      </span>
      <template v-if="waitingForOthers && !assignedLocally">
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-warning/15 border border-warning/30 text-warning">
          <UserCheck
            v-if="todo.external_assignee_name"
            class="w-3 h-3"
          />
          <UserX
            v-else
            class="w-3 h-3"
          />
          {{ todo.external_assignee_name ? `Bei ${todo.external_assignee_name}` : 'Nicht zugewiesen' }}
        </span>
        <AppButton
          variant="secondary"
          size="sm"
          :loading="assigning"
          @click="handleAssignToMe"
        >
          <UserPlus class="w-3 h-3 mr-1" />
          Mir zuweisen
        </AppButton>
      </template>
      <span
        v-for="label in labels"
        :key="label"
        class="px-2 py-0.5 rounded-full text-[11px] bg-primary/10 text-primary"
      >
        {{ label }}
      </span>
      <TodoLabelsPopover
        :todo="todo"
        compact
        @updated="emit('todo-updated', $event)"
      />
      <span
        v-if="assignError"
        class="text-[11px] text-danger"
      >
        {{ assignError }}
      </span>
    </div>
    <AppButton
      v-if="externalUrl"
      variant="ghost"
      size="sm"
      @click="openExternalUrl(externalUrl)"
    >
      <ExternalLink class="w-3.5 h-3.5 mr-1.5" />
      In {{ isJira ? 'Jira' : 'GitLab' }} öffnen
    </AppButton>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import * as E from 'fp-ts/Either';
import { openUrl } from '@tauri-apps/plugin-opener';
import { ExternalLink, Lock, UserCheck, UserPlus, UserX } from 'lucide-vue-next';
import AppButton from '../../../../shared/ui/AppButton.vue';
import ExternalKeyCopyBadge from '../../components/ExternalKeyCopyBadge.vue';
import TodoLabelsPopover from '../../components/TodoLabelsPopover.vue';
import TodoJiraStatusPopover from './TodoJiraStatusPopover.vue';
import { assignExternalTodoToMe, type TodoDto } from '../../api';
import { EVENT_TODOS_UPDATED, dispatchAppEvents } from '../../board/composables/todoHelpers';
import {
  getExternalLabels,
  getExternalUrl,
  isJiraTodo,
  isWaitingForOthers,
} from '../../board/composables/externalTodoHelpers';

const props = defineProps<{
  todo: TodoDto;
}>();

const emit = defineEmits<{
  (e: 'todo-updated', todo: TodoDto): void;
}>();

const assigning = ref(false);
const assignedLocally = ref(false);
const assignError = ref('');

watch(
  () => props.todo.id,
  () => {
    assignedLocally.value = false;
    assignError.value = '';
  }
);

const isJira = computed(() => isJiraTodo(props.todo));
const externalUrl = computed(() => getExternalUrl(props.todo));
const labels = computed(() => getExternalLabels(props.todo));
const waitingForOthers = computed(() => isWaitingForOthers(props.todo));
const scopeLabel = computed(() => (isJira.value ? props.todo.jira_project_key || '' : ''));
const externalState = computed(() => props.todo.gitlab_state || props.todo.jira_state || '');

const openExternalUrl = async (url: string) => {
  await openUrl(url);
};

const handleAssignToMe = async () => {
  if (assigning.value) return;
  assigning.value = true;
  assignError.value = '';
  const res = await assignExternalTodoToMe(props.todo.id)();
  assigning.value = false;
  if (E.isRight(res)) {
    assignedLocally.value = true;
    dispatchAppEvents([EVENT_TODOS_UPDATED]);
  } else {
    assignError.value = res.left.code;
  }
};
</script>
