<template>
  <div>
    <div class="flex items-center justify-between mb-2">
      <span class="text-xs font-semibold text-text-main">Pausen</span>
      <AppButton
        variant="ghost"
        size="sm"
        @click="$emit('add-pause')"
      >
        <Plus class="w-3.5 h-3.5 mr-1" />
        Hinzufügen
      </AppButton>
    </div>

    <div
      v-if="activePauses.length === 0"
      class="text-xs text-text-muted italic"
    >
      Keine Pausen konfiguriert.
    </div>

    <div class="space-y-2">
      <template
        v-for="(p, idx) in pauses"
        :key="p.id"
      >
        <div
          v-show="!p.deleted"
          class="flex items-center gap-2 flex-wrap"
        >
          <AppTimePicker
            :model-value="p.start"
            size="sm"
            granularity="second"
            @update:model-value="updatePause(idx, { start: $event })"
          />
          <AppTimePicker
            :model-value="p.end"
            size="sm"
            granularity="second"
            @update:model-value="updatePause(idx, { end: $event })"
          />
          <span
            v-if="formatPauseDuration(p)"
            class="inline-flex items-center h-8 px-2.5 rounded-lg text-xs font-mono font-medium tabular-nums bg-surface-variant/60 border border-border/80 text-text-muted shrink-0"
          >
            {{ formatPauseDuration(p) }}
          </span>
          <AppTooltip :text="p.counts_as_work ? 'Zählt als Arbeitszeit · Klicken zum Abziehen' : 'Wird abgezogen · Klicken um mitzuzählen'">
            <button
              type="button"
              :class="[
                'inline-flex items-center gap-1 h-8 px-2 rounded-lg border text-[11px] font-medium cursor-pointer select-none shrink-0 transition',
                p.counts_as_work
                  ? 'border-success/35 bg-success/15 text-success'
                  : 'border-warning/35 bg-warning/15 text-warning',
              ]"
              @click="updatePause(idx, { counts_as_work: !p.counts_as_work })"
            >
              <Coffee
                v-if="p.counts_as_work"
                class="w-3 h-3 shrink-0"
              />
              <Pause
                v-else
                class="w-3 h-3 shrink-0"
              />
              <span>{{ p.counts_as_work ? 'Zählt mit' : 'Abziehen' }}</span>
            </button>
          </AppTooltip>
          <AppTooltip text="Pause entfernen">
            <button
              type="button"
              class="btn-icon p-1.5 text-danger hover:bg-danger/10 rounded-lg cursor-pointer shrink-0"
              @click="updatePause(idx, { deleted: true })"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import moment from 'moment';
import type { UIPause } from '../composables/useSplitEntry';
import { formatDurationDisplay } from '../../composables/timeDurationHelpers';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppTimePicker from '../../../../shared/ui/AppTimePicker.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import { Coffee, Pause, Plus, Trash2 } from 'lucide-vue-next';

const props = defineProps<{
  pauses: UIPause[];
}>();

const emit = defineEmits<{
  (e: 'add-pause'): void;
  (e: 'update:pauses', pauses: UIPause[]): void;
}>();

const activePauses = computed(() => props.pauses.filter((p) => !p.deleted));

const formatPauseDuration = (pause: UIPause): string | null => {
  if (!pause.start || !pause.end) return null;
  const start = moment(pause.start, 'HH:mm:ss', true);
  const end = moment(pause.end, 'HH:mm:ss', true);
  if (!start.isValid() || !end.isValid()) return null;
  const seconds = end.diff(start, 'seconds');
  if (seconds < 0) return null;
  return formatDurationDisplay(seconds, true);
};

const updatePause = (index: number, patch: Partial<UIPause>) => {
  const next = props.pauses.map((p, i) => (i === index ? { ...p, ...patch } : p));
  emit('update:pauses', next);
};
</script>
