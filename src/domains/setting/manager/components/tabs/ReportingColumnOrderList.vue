<template>
  <SettingsSectionCard
    title="Spaltenreihenfolge"
    description="Sortiere die aktiven Spalten für Tabelle und Export."
    :icon="ArrowUpDown"
    no-padding
  >
    <div
      v-if="columns.length === 0"
      class="p-4 text-xs text-text-muted italic"
    >
      Keine Spalten ausgewählt.
    </div>
    <div
      v-else
      class="divide-y divide-border/60 bg-surface"
    >
      <div
        v-for="(col, idx) in columns"
        :key="col.key"
        class="flex items-center justify-between px-4 py-2 text-xs text-text-main hover:bg-surface-hover/50 transition"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-5 h-5 rounded-md bg-surface-variant border border-border/70 text-[10px] font-semibold text-text-muted flex items-center justify-center tabular-nums shrink-0">
            {{ idx + 1 }}
          </span>
          <span class="font-medium truncate">{{ col.title }}</span>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <AppTooltip text="Nach oben">
            <button
              type="button"
              :disabled="idx === 0"
              class="btn-icon p-1 text-text-muted hover:text-text-main rounded disabled:opacity-30 cursor-pointer"
              @click="emit('move', idx, -1)"
            >
              <ArrowUp class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
          <AppTooltip text="Nach unten">
            <button
              type="button"
              :disabled="idx === columns.length - 1"
              class="btn-icon p-1 text-text-muted hover:text-text-main rounded disabled:opacity-30 cursor-pointer"
              @click="emit('move', idx, 1)"
            >
              <ArrowDown class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </div>
      </div>
    </div>
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-vue-next'
import AppTooltip from '../../../../../shared/ui/AppTooltip.vue'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'

defineProps<{
  columns: Array<{ title: string; key: string }>
}>()

const emit = defineEmits<{
  move: [index: number, direction: number]
}>()
</script>
