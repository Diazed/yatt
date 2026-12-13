<template>
  <div class="flex items-center gap-1.5 flex-wrap">
    <template v-if="items.length > 0">
      <AppTooltip
        v-for="item in items.slice(0, 2)"
        :key="item.id"
        :text="item.title"
      >
        <button
          type="button"
          :class="pillClass"
          @click="$emit('manage')"
        >
          <Ticket
            v-if="variant === 'jira'"
            class="w-3 h-3 shrink-0"
          />
          <GitBranch
            v-else
            class="w-3 h-3 text-orange-500 shrink-0"
          />
          <span class="truncate">{{ item.label }}</span>
        </button>
      </AppTooltip>
      <button
        v-if="items.length > 2"
        type="button"
        class="px-2 py-0.5 rounded-full bg-surface-variant hover:bg-surface-hover text-text-muted text-[11px] font-medium transition cursor-pointer"
        @click="$emit('manage')"
      >
        +{{ items.length - 2 }}
      </button>
    </template>

    <button
      v-else
      type="button"
      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
      @click="$emit('manage')"
    >
      <Plus class="w-3 h-3" />
      <span>Verknüpfen</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { GitBranch, Plus, Ticket } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';

const props = defineProps<{
  items: { id: string; label: string; title: string }[];
  variant: 'gitlab' | 'jira';
}>();

defineEmits<{ (e: 'manage'): void }>();

const pillClass = computed(() =>
  props.variant === 'jira'
    ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 text-[11px] font-medium font-mono transition cursor-pointer'
    : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-variant hover:bg-surface-hover text-text-main text-[11px] font-medium max-w-[180px] truncate transition cursor-pointer'
);
</script>
