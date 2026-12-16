<template>
  <div class="px-5 py-3 border-b border-border/80 flex items-center justify-between gap-3 shrink-0 bg-surface-variant/20">
    <div class="flex items-center gap-2 min-w-0">
      <DialogTitle class="text-xs font-semibold uppercase tracking-wider text-text-muted">
        {{ isEditMode ? 'Todo' : 'Neues Todo' }}
      </DialogTitle>
      <ExternalKeyCopyBadge
        v-if="currentTodo && getExternalKey(currentTodo)"
        :todo="currentTodo"
        compact
      />
      <AppTooltip
        v-if="currentTodo?.gitlab_confidential"
        text="Vertrauliches GitLab-Issue"
      >
        <span
          data-testid="gitlab-confidential-icon"
          class="inline-flex items-center text-amber-600 dark:text-amber-400 shrink-0"
        >
          <Lock class="w-3.5 h-3.5" />
        </span>
      </AppTooltip>
    </div>
    <DialogClose as-child>
      <button
        type="button"
        class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
        aria-label="Schließen"
      >
        <X class="w-4 h-4" />
      </button>
    </DialogClose>
  </div>
</template>

<script setup lang="ts">
import { DialogClose, DialogTitle } from 'reka-ui';
import { Lock, X } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import ExternalKeyCopyBadge from '../../components/ExternalKeyCopyBadge.vue';
import type { TodoDto } from '../../api';
import { getExternalKey } from '../../board/composables/externalTodoHelpers';

defineProps<{
  isEditMode: boolean;
  currentTodo: TodoDto | null;
}>();
</script>
