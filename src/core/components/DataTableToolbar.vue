<template>
  <div class="p-4 border-b border-border flex items-center justify-between gap-3 flex-wrap bg-surface">
    <div
      v-if="!hideSearch"
      class="relative max-w-xs w-full"
    >
      <input
        :value="search"
        type="text"
        :placeholder="searchLabel || 'Suchen...'"
        class="input-text pl-9 text-xs"
        @input="$emit('update:search', ($event.target as HTMLInputElement).value)"
      >
      <Search class="absolute left-3 top-2.5 w-4 h-4 text-text-muted pointer-events-none" />
      <button
        v-if="search"
        type="button"
        class="absolute right-2.5 top-2.5 text-text-muted hover:text-text-main cursor-pointer"
        @click="$emit('update:search', '')"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>
    <div v-else />

    <div class="flex items-center gap-2 flex-wrap">
      <slot name="toolbar-actions" />

      <DropdownMenuRoot v-if="columns.length > 1">
        <DropdownMenuTrigger as-child>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-surface text-xs text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
          >
            <SlidersHorizontal class="w-3.5 h-3.5" />
            <span>Spalten</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
          <DropdownMenuContent
            align="end"
            :side-offset="4"
            class="z-50 min-w-40 rounded-xl border border-border bg-surface p-1 shadow-xl outline-none"
          >
            <DropdownMenuCheckboxItem
              v-for="col in columns"
              :key="col.id"
              :model-value="col.visible"
              class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-text-main cursor-pointer select-none outline-none data-[highlighted]:bg-surface-hover"
              @update:model-value="$emit('toggle-column', col.id, Boolean($event))"
            >
              <span class="w-3.5 h-3.5 inline-flex items-center justify-center text-primary">
                <Check
                  v-if="col.visible"
                  class="w-3.5 h-3.5"
                />
              </span>
              <span>{{ col.label }}</span>
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenuPortal>
      </DropdownMenuRoot>

      <AppTooltip
        v-if="!hideCreate"
        :text="createLabel || 'Hinzufügen'"
      >
        <AppButton
          variant="primary"
          size="sm"
          class="h-8 w-8 !p-0"
          :aria-label="createLabel || 'Hinzufügen'"
          @click="$emit('create')"
        >
          <Plus class="w-4 h-4" />
        </AppButton>
      </AppTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui';
import AppButton from '../../shared/ui/AppButton.vue';
import AppTooltip from '../../shared/ui/AppTooltip.vue';
import { Check, Plus, Search, SlidersHorizontal, X } from 'lucide-vue-next';

export interface ColumnToggleItem {
  id: string;
  label: string;
  visible: boolean;
}

defineProps<{
  search: string;
  hideSearch?: boolean;
  searchLabel?: string;
  hideCreate?: boolean;
  createLabel?: string;
  columns: ColumnToggleItem[];
}>();

defineEmits<{
  (e: 'update:search', value: string): void;
  (e: 'toggle-column', id: string, visible: boolean): void;
  (e: 'create'): void;
}>();
</script>
