<template>
  <AppDropdownMenu
    :items="menuItems"
    :align="compact ? 'end' : 'start'"
  >
    <button
      type="button"
      aria-label="Status ändern"
      :title="statusLabel"
      :class="[
        'inline-flex items-center gap-1.5 rounded-full border transition cursor-pointer select-none',
        compact
          ? 'px-1.5 py-0.5 text-[10px] font-medium border-border/70 bg-surface-variant/40 text-text-muted hover:text-text-main hover:bg-surface-hover'
          : 'px-2.5 py-1 text-xs font-medium border-border bg-surface text-text-main hover:bg-surface-hover',
      ]"
      @click.stop
    >
      <span
        :class="[
          'rounded-full shrink-0',
          compact ? 'w-2 h-2' : 'w-2.5 h-2.5',
        ]"
        :style="{ backgroundColor: dotColor }"
      />
      <span
        v-if="!compact || currentStatusName"
        :class="['truncate', compact ? 'max-w-[76px]' : 'max-w-[140px]']"
      >
        {{ statusLabel }}
      </span>
      <ChevronDown class="w-3 h-3 text-text-muted shrink-0" />
    </button>
  </AppDropdownMenu>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ChevronDown } from 'lucide-vue-next';
import AppDropdownMenu from '../../../shared/ui/AppDropdownMenu.vue';
import type { ContextMenuEntry } from '../../../shared/ui/contextMenuTypes';
import type { TodoStatus } from '../api';

const props = withDefaults(
  defineProps<{
    statuses: TodoStatus[];
    currentStatusId: string;
    currentStatusName?: string;
    currentStatusColor?: string | null;
    compact?: boolean;
  }>(),
  {
    currentStatusName: undefined,
    currentStatusColor: null,
    compact: false,
  }
);

const emit = defineEmits<{
  select: [statusId: string];
}>();

const activeStatus = computed(
  () => props.statuses.find((s) => s.id === props.currentStatusId) ?? null
);
const statusLabel = computed(
  () => props.currentStatusName || activeStatus.value?.name || 'Status'
);
const dotColor = computed(
  () => props.currentStatusColor ?? activeStatus.value?.color ?? '#94a3b8'
);

const menuItems = computed<ContextMenuEntry[]>(() =>
  [...props.statuses]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((st) => ({
      type: 'item',
      id: `quick-status-${st.id}`,
      label: st.name,
      dotColor: st.color ?? undefined,
      checked: st.id === props.currentStatusId,
      onSelect: () => {
        if (st.id !== props.currentStatusId) {
          emit('select', st.id);
        }
      },
    }))
);
</script>
