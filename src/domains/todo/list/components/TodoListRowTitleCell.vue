<template>
  <td
    class="py-1.5 px-2.5 cursor-pointer max-w-[320px]"
    @click="$emit('open-todo')"
  >
    <div class="flex items-center gap-1.5 min-w-0">
      <TodoUnreadBubble
        v-if="todo.has_unread_updates"
        :reason="todo.unread_reason"
        size="sm"
      />
      <ExternalKeyCopyBadge
        v-if="externalKey"
        :todo="todo"
        compact
        class="shrink-0"
      />
      <AppTooltip
        v-if="todo.gitlab_confidential"
        text="Vertrauliches GitLab-Issue"
      >
        <span
          class="inline-flex items-center text-amber-600 dark:text-amber-400 shrink-0"
          @click.stop
        >
          <Lock class="w-3 h-3" />
        </span>
      </AppTooltip>
      <AppTooltip :text="todo.title">
        <span
          :class="[
            'text-[13px] font-medium truncate',
            isDone ? 'line-through text-text-muted' : 'text-text-main',
          ]"
        >
          {{ todo.title }}
        </span>
      </AppTooltip>
      <span
        v-if="waitingForOthers && todo.external_assignee_name"
        class="px-1.5 py-0.25 rounded-full bg-surface-variant text-text-muted text-[10px] shrink-0"
      >
        Wartet auf {{ todo.external_assignee_name }}
      </span>
      <AppTooltip
        v-if="externalUrl"
        :text="`In ${externalProvider} öffnen`"
      >
        <button
          type="button"
          class="btn-icon p-0.5 text-text-muted hover:text-primary shrink-0"
          @click.stop="openExternal(externalUrl)"
        >
          <ExternalLink class="w-3 h-3" />
        </button>
      </AppTooltip>
      <div
        v-if="todo.tags.length > 0 || externalLabels.length > 0"
        class="hidden lg:flex items-center gap-1 shrink-0"
      >
        <span
          v-for="tag in todo.tags.slice(0, 2)"
          :key="tag.id"
          class="px-1.5 py-0.25 rounded-full text-[10px] border border-border bg-surface-variant/50 whitespace-nowrap"
          :style="tag.color ? { borderColor: tag.color, color: tag.color } : undefined"
        >
          {{ tag.name }}
        </span>
        <span
          v-for="label in externalLabels.slice(0, 2)"
          :key="label"
          class="px-1.5 py-0.25 rounded-full text-[10px] font-medium bg-primary/10 text-primary whitespace-nowrap"
        >
          {{ label }}
        </span>
      </div>
      <TodoLabelsPopover
        :todo="todo"
        compact
      />
    </div>
  </td>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { openUrl } from '@tauri-apps/plugin-opener';
import { ExternalLink, Lock } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import ExternalKeyCopyBadge from '../../components/ExternalKeyCopyBadge.vue';
import TodoLabelsPopover from '../../components/TodoLabelsPopover.vue';
import TodoUnreadBubble from '../../components/TodoUnreadBubble.vue';
import type { TodoDto } from '../../api';
import {
  getExternalKey,
  getExternalLabels,
  getExternalProviderName,
  getExternalUrl,
  isWaitingForOthers,
} from '../../board/composables/externalTodoHelpers';

const props = defineProps<{
  todo: TodoDto;
  isDone: boolean;
}>();

defineEmits<{ (e: 'open-todo'): void }>();

const externalKey = computed(() => getExternalKey(props.todo));
const externalLabels = computed(() => getExternalLabels(props.todo));
const externalUrl = computed(() => getExternalUrl(props.todo));
const externalProvider = computed(() => getExternalProviderName(props.todo));
const waitingForOthers = computed(() => isWaitingForOthers(props.todo));

const openExternal = async (url: string) => {
  await openUrl(url);
};
</script>
