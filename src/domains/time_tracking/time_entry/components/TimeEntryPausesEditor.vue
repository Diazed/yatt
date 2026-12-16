<template>
  <div class="space-y-2.5">
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5">
        <span class="text-xs font-semibold text-text-muted">Pausen</span>
        <AppInfoHint
          text="Abgezogene Pausen reduzieren die Netto-Arbeitszeit. Mitgezählte Pausen, z. B. Pomodoro-Kurzpausen, bleiben Teil der Arbeitszeit."
        />
      </div>
      <button
        type="button"
        aria-label="Pause hinzufügen"
        class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-primary hover:bg-primary/10 transition cursor-pointer"
        @click="emit('add')"
      >
        <Plus class="w-3.5 h-3.5" />
        <span>Pause</span>
      </button>
    </div>
    <div
      v-if="pauses.length > 0"
      class="space-y-2"
    >
      <div
        v-for="(p, i) in pauses"
        :key="p.id"
        class="flex items-center gap-2 flex-wrap sm:flex-nowrap"
      >
        <YattTimeInput
          v-model="p.start_time"
          :base-date="baseDate"
          :granularity="showSeconds ? 'second' : 'minute'"
          density="compact"
        />
        <YattTimeInput
          v-model="p.end_time"
          :base-date="baseDate"
          :granularity="showSeconds ? 'second' : 'minute'"
          density="compact"
        />
        <span
          v-if="formatPauseDuration(p)"
          class="inline-flex items-center h-8 px-2.5 rounded-lg text-xs font-mono font-medium tabular-nums bg-surface-variant/60 border border-border/80 text-text-muted shrink-0"
        >
          {{ formatPauseDuration(p) }}
        </span>
        <div
          class="inline-flex items-center h-8 rounded-lg border border-border/80 bg-surface-variant/30 p-0.5 shrink-0"
          role="group"
          aria-label="Pausenart"
        >
          <button
            type="button"
            :class="[
              'inline-flex items-center gap-1 h-full px-2 rounded-md text-[11px] border transition cursor-pointer',
              !p.counts_as_work
                ? 'bg-warning/15 text-warning border-warning/40 font-semibold'
                : 'border-transparent text-text-muted hover:text-text-main font-medium',
            ]"
            @click="p.counts_as_work = false"
          >
            <PauseIcon class="w-3 h-3 shrink-0" />
            <span>Abziehen</span>
          </button>
          <button
            type="button"
            :class="[
              'inline-flex items-center gap-1 h-full px-2 rounded-md text-[11px] border transition cursor-pointer',
              p.counts_as_work
                ? 'bg-success/15 text-success border-success/40 font-semibold'
                : 'border-transparent text-text-muted hover:text-text-main font-medium',
            ]"
            @click="p.counts_as_work = true"
          >
            <Coffee class="w-3 h-3 shrink-0" />
            <span>Zählt mit</span>
          </button>
        </div>
        <AppTooltip text="Pause löschen">
          <button
            type="button"
            class="p-1.5 text-text-muted hover:text-danger hover:bg-danger/10 rounded-lg transition cursor-pointer shrink-0"
            aria-label="Pause löschen"
            @click="emit('remove', i)"
          >
            <Trash2 class="w-3.5 h-3.5" />
          </button>
        </AppTooltip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { Coffee, Pause as PauseIcon, Plus, Trash2 } from 'lucide-vue-next';
import YattTimeInput from '../../../../core/components/YattTimeInput.vue';
import AppInfoHint from '../../../../shared/ui/AppInfoHint.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { Pause } from '../../api';
import { formatDurationDisplay, parseUtcMs } from '../../composables/timeDurationHelpers';

const pauses = defineModel<Pause[]>({ required: true });

const props = defineProps<{
  baseDate: string;
  showSeconds: boolean;
}>();

const emit = defineEmits<{
  remove: [index: number];
  add: [];
}>();

const nowMs = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  timer = setInterval(() => {
    nowMs.value = Date.now();
  }, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});

const formatPauseDuration = (pause: Pause): string | null => {
  if (!pause.start_time) return null;
  const startMs = parseUtcMs(pause.start_time);
  const endMs = pause.end_time ? parseUtcMs(pause.end_time) : nowMs.value;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return null;
  const seconds = Math.floor((endMs - startMs) / 1000);
  return formatDurationDisplay(seconds, props.showSeconds);
};
</script>
