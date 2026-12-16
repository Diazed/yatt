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

      <PopoverRoot v-if="columns.length > 1">
        <PopoverTrigger as-child>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-surface text-xs text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
          >
            <SlidersHorizontal class="w-3.5 h-3.5" />
            <span>Spalten</span>
          </button>
        </PopoverTrigger>
        <PopoverPortal>
          <PopoverContent
            align="end"
            :side-offset="4"
            class="z-50 w-64 rounded-xl border border-border bg-surface p-1.5 shadow-xl outline-none"
          >
            <div class="flex items-center justify-between px-2 py-1.5 border-b border-border/60 mb-1">
              <span class="text-[11px] font-semibold text-text-muted uppercase tracking-wider">Spalten</span>
              <button
                v-if="isColumnCustomized"
                type="button"
                class="text-[11px] text-primary hover:underline cursor-pointer"
                @click="$emit('reset-columns')"
              >
                Zurücksetzen
              </button>
            </div>
            <div class="max-h-72 overflow-y-auto space-y-0.5">
              <div
                v-for="(col, idx) in columns"
                :key="col.id"
                class="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-text-main hover:bg-surface-hover transition"
              >
                <button
                  type="button"
                  role="checkbox"
                  :aria-checked="col.visible"
                  class="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer select-none"
                  @click="$emit('toggle-column', col.id, !col.visible)"
                >
                  <span
                    :class="[
                      'w-3.5 h-3.5 rounded border inline-flex items-center justify-center shrink-0 transition',
                      col.visible
                        ? 'bg-primary border-primary text-white'
                        : 'border-border bg-surface',
                    ]"
                  >
                    <Check
                      v-if="col.visible"
                      class="w-2.5 h-2.5"
                    />
                  </span>
                  <span class="truncate">{{ col.label }}</span>
                </button>
                <div class="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Nach oben"
                    :disabled="idx === 0"
                    class="p-0.5 rounded text-text-muted hover:text-text-main hover:bg-surface-variant disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                    @click="$emit('move-column', col.id, -1)"
                  >
                    <ArrowUp class="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Nach unten"
                    :disabled="idx === columns.length - 1"
                    class="p-0.5 rounded text-text-muted hover:text-text-main hover:bg-surface-variant disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                    @click="$emit('move-column', col.id, 1)"
                  >
                    <ArrowDown class="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </PopoverContent>
        </PopoverPortal>
      </PopoverRoot>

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
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from 'reka-ui';
import AppButton from '../../shared/ui/AppButton.vue';
import AppTooltip from '../../shared/ui/AppTooltip.vue';
import { ArrowDown, ArrowUp, Check, Plus, Search, SlidersHorizontal, X } from 'lucide-vue-next';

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
  isColumnCustomized?: boolean;
}>();

defineEmits<{
  (e: 'update:search', value: string): void;
  (e: 'toggle-column', id: string, visible: boolean): void;
  (e: 'move-column', id: string, direction: -1 | 1): void;
  (e: 'reset-columns'): void;
  (e: 'create'): void;
}>();
</script>
