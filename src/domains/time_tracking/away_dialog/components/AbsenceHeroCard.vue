<template>
  <div class="rounded-xl border border-border/80 bg-surface-variant/25 p-4 space-y-3">
    <div class="flex items-start justify-between gap-3">
      <div class="flex items-start gap-3 min-w-0">
        <div
          class="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
          :class="iconTileClass"
        >
          <component
            :is="heroIcon"
            class="w-5 h-5"
          />
        </div>
        <div class="min-w-0 space-y-0.5">
          <h3 class="text-base font-semibold text-text-main tabular-nums">
            {{ headline }}
          </h3>
          <p class="text-xs text-text-muted leading-relaxed">
            {{ subtitle }}
          </p>
        </div>
      </div>

      <span
        class="shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium border"
        :class="badgeClass"
      >
        {{ badgeLabel }}
      </span>
    </div>

    <div class="grid grid-cols-2 gap-3 pt-2.5 border-t border-border/60 text-xs">
      <div class="min-w-0">
        <span class="block text-[11px] text-text-muted">Aktivität</span>
        <span class="font-medium text-text-main truncate block">{{ activityName }}</span>
      </div>
      <div class="min-w-0">
        <span class="inline-flex items-center gap-1.5 text-[11px] text-text-muted">
          Zeitraum
          <span
            class="w-1.5 h-1.5 rounded-full animate-pulse"
            :class="liveDotClass"
          />
        </span>
        <span class="font-mono tabular-nums font-medium text-text-main truncate block">
          {{ timeRangeLabel }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Clock, Coffee, Moon, PauseCircle } from 'lucide-vue-next';
import type { AbsenceDialogMode } from '../composables/awayPausePolicy';

const props = defineProps<{
  mode: AbsenceDialogMode;
  isShortBreak: boolean;
  headline: string;
  subtitle: string;
  activityName: string;
  timeRangeLabel: string;
  icon: 'clock' | 'moon';
}>();

const tone = computed(() => {
  if (props.mode === 'paused') return 'primary';
  return props.isShortBreak ? 'success' : 'warning';
});

const iconTileClass = computed(() => {
  if (tone.value === 'primary') return 'bg-primary/10 text-primary border-primary/20';
  if (tone.value === 'success') return 'bg-success/10 text-success border-success/20';
  return 'bg-warning/10 text-warning border-warning/20';
});

const badgeClass = computed(() => {
  if (tone.value === 'primary') return 'bg-primary/10 text-primary border-primary/20';
  if (tone.value === 'success') return 'bg-success/10 text-success border-success/20';
  return 'bg-warning/10 text-warning border-warning/20';
});

const liveDotClass = computed(() => {
  if (tone.value === 'primary') return 'bg-primary';
  if (tone.value === 'success') return 'bg-success';
  return 'bg-warning';
});

const heroIcon = computed(() => {
  if (props.mode === 'paused') return PauseCircle;
  if (props.isShortBreak) return Coffee;
  return props.icon === 'moon' ? Moon : Clock;
});

const badgeLabel = computed(() => {
  if (props.mode === 'paused') return 'Pausenmodus aktiv';
  if (props.isShortBreak) return '< 15 Min. · Kaffeepause möglich';
  return '≥ 15 Min. · Pause empfohlen';
});
</script>
