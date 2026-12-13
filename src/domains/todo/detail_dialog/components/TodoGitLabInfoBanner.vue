<template>
  <div class="px-3 py-2 rounded-lg bg-surface-variant/40 border border-border flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <span
        :class="[
          'inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold font-mono',
          keyBadgeClass,
        ]"
      >
        <GitMerge
          v-if="isMr"
          class="w-3 h-3"
        />
        {{ externalKey }}
      </span>
      <span
        v-if="scopeLabel"
        class="text-text-muted font-mono"
      >
        {{ scopeLabel }}
      </span>
      <span
        v-if="externalState"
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
      In {{ isJiraTodo(todo) ? 'Jira' : 'GitLab' }} öffnen
    </AppButton>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import * as E from 'fp-ts/Either';
import { openUrl } from '@tauri-apps/plugin-opener';
import { ExternalLink, GitMerge, UserCheck, UserPlus, UserX } from 'lucide-vue-next';
import AppButton from '../../../../shared/ui/AppButton.vue';
import { assignExternalTodoToMe, type TodoDto } from '../../api';
import { EVENT_TODOS_UPDATED, dispatchAppEvents } from '../../board/composables/todoHelpers';
import {
  getExternalKey,
  getExternalLabels,
  getExternalUrl,
  isGitLabMr,
  isJiraTodo,
  isWaitingForOthers,
} from '../../board/composables/externalTodoHelpers';

const props = defineProps<{
  todo: TodoDto;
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

const isMr = computed(() => isGitLabMr(props.todo));
const externalKey = computed(() => getExternalKey(props.todo));
const externalUrl = computed(() => getExternalUrl(props.todo));
const labels = computed(() => getExternalLabels(props.todo));
const waitingForOthers = computed(() => isWaitingForOthers(props.todo));
const scopeLabel = computed(() => props.todo.gitlab_repo_path || props.todo.jira_project_key || '');
const externalState = computed(() => props.todo.gitlab_state || props.todo.jira_state || '');

const keyBadgeClass = computed(() => {
  if (isMr.value) return 'bg-purple-500/15 text-purple-600 dark:text-purple-400';
  if (isJiraTodo(props.todo)) return 'bg-blue-500/15 text-blue-600 dark:text-blue-400';
  return 'bg-orange-500/15 text-orange-600 dark:text-orange-400';
});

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
