<template>
  <AppTooltip :text="todoId ? `${fullText} – Klicken zum Öffnen` : fullText">
    <button
      v-if="todoId"
      type="button"
      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 min-w-0 max-w-full overflow-hidden transition cursor-pointer"
      @click.stop="openTodo"
    >
      <CheckSquare class="w-3 h-3 shrink-0" />
      <span
        v-if="gitlabIid != null"
        class="font-mono font-semibold shrink-0"
      >#{{ gitlabIid }}</span>
      <span class="truncate">{{ title }}</span>
    </button>
    <span
      v-else
      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-primary/10 text-primary border border-primary/25 min-w-0 max-w-full overflow-hidden"
    >
      <CheckSquare class="w-3 h-3 shrink-0" />
      <span
        v-if="gitlabIid != null"
        class="font-mono font-semibold shrink-0"
      >#{{ gitlabIid }}</span>
      <span class="truncate">{{ title }}</span>
    </span>
  </AppTooltip>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { CheckSquare } from 'lucide-vue-next';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';

const props = defineProps<{
  todoId?: string | null;
  title: string;
  gitlabIid?: number | null;
}>();

const fullText = computed(() =>
  props.gitlabIid != null ? `#${props.gitlabIid} ${props.title}` : props.title
);

const openTodo = () => {
  if (!props.todoId) return;
  window.dispatchEvent(new CustomEvent('open-todo-by-id', { detail: props.todoId }));
};
</script>
