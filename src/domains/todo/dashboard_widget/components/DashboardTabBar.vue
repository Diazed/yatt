<template>
  <div class="flex items-center border-b border-border bg-surface-variant/30 select-none">
    <!-- Scrollable tabs -->
    <div class="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto px-3 pt-2">
      <AppTooltip text="Zuletzt verwendet">
        <button
          :class="tabClass('recent')"
          aria-label="Zuletzt verwendet"
          @click="$emit('select-tab', 'recent')"
        >
          <History class="w-4 h-4" />
        </button>
      </AppTooltip>

      <button
        :class="tabClass('todos')"
        @click="$emit('select-tab', 'todos')"
      >
        <CheckSquare class="w-4 h-4" />
        <span>Todos</span>
        <span
          v-if="openTodosCount > 0"
          class="px-1.5 py-0.25 text-[10px] font-semibold rounded-full bg-primary/10 text-primary"
        >
          {{ openTodosCount }}
        </span>
      </button>

      <button
        v-for="project in projects"
        :key="project.id"
        :class="tabClass(project.id)"
        @click="$emit('select-tab', project.id)"
      >
        <DynamicLucideIcon
          v-if="project.icon"
          :name="project.icon"
          icon-class="w-4 h-4 shrink-0"
        />
        <FolderIcon
          v-else
          class="w-4 h-4 shrink-0"
        />
        <span>{{ project.name }}</span>
      </button>
    </div>

    <!-- Pinned right-side action (never scrolls away) -->
    <div
      v-if="hasActiveTodo && !isFocusingActiveTodo"
      class="shrink-0 px-2.5 border-l border-border/60 flex items-center"
    >
      <AppTooltip text="Zum aktiven Todo">
        <button
          type="button"
          aria-label="Zum aktiven Todo"
          class="relative inline-flex items-center justify-center w-7 h-7 rounded-lg bg-primary/12 text-primary border border-primary/25 hover:bg-primary/20 transition cursor-pointer"
          @click="$emit('focus-active-todo')"
        >
          <Target class="w-3.5 h-3.5" />
          <span class="absolute -top-0.5 -right-0.5 flex h-2 w-2">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75" />
            <span class="relative inline-flex rounded-full h-2 w-2 bg-danger" />
          </span>
        </button>
      </AppTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { History, Folder as FolderIcon, CheckSquare, Target } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import DynamicLucideIcon from '../../../../shared/ui/DynamicLucideIcon.vue';
import type { Project } from '../../../project/api';

const props = defineProps<{
  activeTab: string;
  projects: Project[];
  openTodosCount: number;
  hasActiveTodo: boolean;
  isFocusingActiveTodo: boolean;
}>();

defineEmits<{
  (e: 'select-tab', tabId: string): void;
  (e: 'focus-active-todo'): void;
}>();

const tabClass = (tabId: string) => [
  'flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition border-b-2 cursor-pointer shrink-0',
  !props.isFocusingActiveTodo && props.activeTab === tabId
    ? 'border-primary text-primary bg-surface'
    : 'border-transparent text-text-muted hover:text-text-main hover:bg-surface-hover/50',
];
</script>
