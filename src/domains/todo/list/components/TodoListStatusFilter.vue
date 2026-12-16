<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        aria-label="Status-Filter konfigurieren"
        :class="[
          'h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border text-xs font-medium transition cursor-pointer select-none shrink-0',
          hasHidden
            ? 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15'
            : 'border-border bg-surface text-text-muted hover:text-text-main hover:bg-surface-hover',
        ]"
      >
        <ListFilter class="w-3.5 h-3.5" />
        <span>Status</span>
        <span
          v-if="hasHidden"
          class="px-1.5 py-0.25 rounded-full text-[10px] font-semibold bg-primary/15 text-primary"
        >
          {{ visibleCount }}/{{ totalCount }}
        </span>
      </button>
    </DropdownMenuTrigger>

    <DropdownMenuPortal>
      <DropdownMenuContent
        align="start"
        :side-offset="4"
        :collision-padding="8"
        class="z-50 min-w-56 rounded-xl border border-border bg-surface p-1.5 shadow-xl outline-none select-none"
      >
        <div class="flex items-center justify-between gap-2 px-2 py-1 mb-1 border-b border-border/70">
          <button
            type="button"
            class="text-[11px] font-medium text-text-muted hover:text-primary transition cursor-pointer"
            @click="$emit('show-all')"
          >
            Alle
          </button>
          <button
            type="button"
            class="text-[11px] font-medium text-text-muted hover:text-primary transition cursor-pointer"
            @click="$emit('show-only-open')"
          >
            Nur offene
          </button>
        </div>

        <DropdownMenuCheckboxItem
          v-for="st in sortedStatuses"
          :key="st.id"
          :model-value="!hiddenSet.has(st.id)"
          class="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-text-main cursor-pointer outline-none data-[highlighted]:bg-surface-hover"
          @select.prevent="$emit('toggle-status', st.id)"
        >
          <span class="flex items-center gap-2 min-w-0">
            <span
              class="w-2.5 h-2.5 rounded-full shrink-0"
              :style="{ backgroundColor: st.color || '#64748b' }"
            />
            <span class="truncate">{{ st.name }}</span>
          </span>
          <span class="flex items-center gap-2 shrink-0">
            <span class="text-[11px] font-mono text-text-muted">
              {{ countsByStatus[st.id] ?? 0 }}
            </span>
            <span class="w-3.5 h-3.5 inline-flex items-center justify-center text-primary">
              <Check
                v-if="!hiddenSet.has(st.id)"
                class="w-3.5 h-3.5"
              />
            </span>
          </span>
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui';
import { Check, ListFilter } from 'lucide-vue-next';
import type { TodoStatus } from '../../api';

const props = defineProps<{
  statuses: TodoStatus[];
  hiddenStatusIds: string[];
  countsByStatus: Record<string, number>;
}>();

defineEmits<{
  'toggle-status': [statusId: string];
  'show-all': [];
  'show-only-open': [];
}>();

const sortedStatuses = computed(() =>
  [...props.statuses].sort((a, b) => a.sort_order - b.sort_order)
);
const hiddenSet = computed(() => new Set(props.hiddenStatusIds));
const totalCount = computed(() => props.statuses.length);
const visibleCount = computed(
  () => props.statuses.filter((st) => !hiddenSet.value.has(st.id)).length
);
const hasHidden = computed(() => totalCount.value > 0 && visibleCount.value < totalCount.value);
</script>
