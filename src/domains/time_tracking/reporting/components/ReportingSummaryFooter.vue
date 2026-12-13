<template>
  <div>
    <!-- Day Adjustments Strip -->
    <div
      v-if="dayAdjustments.length > 0"
      class="px-5 py-2.5 border-t border-border bg-surface-variant/15 flex flex-wrap items-center gap-2"
    >
      <span class="text-xs font-medium text-text-muted mr-1">
        Tages-Ausnahmen:
      </span>
      <span
        v-for="adj in dayAdjustments"
        :key="adj.id"
        :class="[
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition',
          getAdjustmentBadgeClass(adj),
        ]"
      >
        <AppTooltip :text="adj.note || formatAdjustmentLabel(adj)">
          <button
            type="button"
            class="inline-flex items-center gap-1 cursor-pointer hover:underline"
            @click="$emit('edit-adjustment', adj)"
          >
            <span class="tabular-nums font-semibold">{{ formatAdjustmentDate(adj.date) }}</span>
            <span>·</span>
            <span>{{ formatAdjustmentLabel(adj) }}</span>
          </button>
        </AppTooltip>
        <AppTooltip text="Entfernen">
          <button
            type="button"
            class="p-0.5 rounded hover:bg-black/10 transition cursor-pointer"
            @click="$emit('remove-adjustment', adj.date)"
          >
            <X class="w-3 h-3" />
          </button>
        </AppTooltip>
      </span>
    </div>

    <!-- Summary Footer -->
    <div class="px-5 py-3 border-t border-border bg-surface-variant/30 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <span class="text-[11px] text-text-muted">
        Tipp: Doppelklick auf eine Zelle kopiert deren Wert
      </span>
      <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
        <span class="text-sm font-semibold text-text-main">
          Gesamt: <strong class="text-primary font-bold ml-1">{{ formatDuration(summary.totalDurationSeconds) }}</strong>
        </span>
        <span class="text-sm font-semibold text-text-muted">
          Soll: <strong class="text-text-main font-bold ml-1">{{ formatDuration(summary.targetDurationSeconds) }}</strong>
        </span>
        <span class="inline-flex items-center gap-1.5 text-sm font-semibold text-text-muted">
          <span>
            Überstunden:
            <strong
              class="font-bold ml-1"
              :class="overtimeColorClass"
            >{{ formattedOvertime }}</strong>
          </span>
          <AppInfoHint
            text="Soll-Zeit basiert auf deinen Tageszielen für Tage mit Einträgen sowie eingetragenen Abwesenheiten/Gleittagen. Überstunden = Gesamt − Soll."
            side="top"
          />
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { format, parseISO } from 'date-fns';
import { X } from 'lucide-vue-next';
import AppInfoHint from '../../../../shared/ui/AppInfoHint.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { DayAdjustment } from '../../api';
import type { ReportSummary } from '../composables/reportingSummary';
import {
  formatAdjustmentLabel,
  getAdjustmentBadgeClass,
} from '../../composables/dayAdjustmentHelpers';

const props = defineProps<{
  summary: ReportSummary;
  dayAdjustments: DayAdjustment[];
  formatDuration: (seconds: number) => string;
  formatSignedDuration: (seconds: number) => string;
}>();

defineEmits<{
  (e: 'edit-adjustment', adjustment: DayAdjustment): void;
  (e: 'remove-adjustment', date: string): void;
}>();

const formattedOvertime = computed(() =>
  props.formatSignedDuration(props.summary.overtimeSeconds)
);

const overtimeColorClass = computed(() => {
  if (formattedOvertime.value.startsWith('+')) return 'text-success';
  if (formattedOvertime.value.startsWith('-')) return 'text-danger';
  return 'text-text-muted';
});

const formatAdjustmentDate = (dateStr: string): string =>
  format(parseISO(dateStr), 'dd.MM.yyyy');
</script>
