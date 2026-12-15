<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
    <!-- Previous Entry -->
    <div class="rounded-lg border border-border bg-surface px-3 py-2 flex flex-col justify-between gap-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
          Vorheriger Eintrag
        </span>
        <span
          v-if="prevStatus"
          :class="[
            'text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
            prevStatus.tone === 'danger'
              ? 'bg-danger/15 text-danger'
              : prevStatus.tone === 'success'
                ? 'bg-success/15 text-success'
                : 'bg-surface-hover text-text-muted',
          ]"
        >
          {{ prevStatus.label }}
        </span>
      </div>

      <template v-if="previousEntry">
        <div class="flex items-center justify-between gap-2 min-w-0">
          <div class="flex items-center gap-1.5 min-w-0">
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: previousEntry.activity_color || '#6366f1' }"
            />
            <span class="text-xs font-medium text-text-main truncate">
              {{ getEntryDisplayTitle(previousEntry) }}
            </span>
          </div>
          <button
            v-if="previousEntry.end_time && prevStatus?.gapSeconds !== 0"
            type="button"
            aria-label="An vorherigen Eintrag andocken"
            class="shrink-0 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            @click="$emit('snap-previous')"
          >
            Andocken
          </button>
        </div>
        <div class="text-[11px] text-text-muted font-mono">
          {{ formatClock(previousEntry.start_time) }} –
          {{ previousEntry.end_time ? formatClock(previousEntry.end_time) : 'Läuft' }}
        </div>
      </template>
      <div
        v-else
        class="text-xs text-text-muted italic py-1"
      >
        Kein vorheriger Eintrag
      </div>
    </div>

    <!-- Next Entry -->
    <div class="rounded-lg border border-border bg-surface px-3 py-2 flex flex-col justify-between gap-1.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
          Nachfolgender Eintrag
        </span>
        <span
          v-if="nextStatus"
          :class="[
            'text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
            nextStatus.tone === 'danger'
              ? 'bg-danger/15 text-danger'
              : nextStatus.tone === 'success'
                ? 'bg-success/15 text-success'
                : 'bg-surface-hover text-text-muted',
          ]"
        >
          {{ nextStatus.label }}
        </span>
      </div>

      <template v-if="nextEntry">
        <div class="flex items-center justify-between gap-2 min-w-0">
          <div class="flex items-center gap-1.5 min-w-0">
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: nextEntry.activity_color || '#6366f1' }"
            />
            <span class="text-xs font-medium text-text-main truncate">
              {{ getEntryDisplayTitle(nextEntry) }}
            </span>
          </div>
          <button
            v-if="endTime && nextStatus?.gapSeconds !== 0"
            type="button"
            aria-label="An nachfolgenden Eintrag andocken"
            class="shrink-0 text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            @click="$emit('snap-next')"
          >
            Andocken
          </button>
        </div>
        <div class="text-[11px] text-text-muted font-mono">
          {{ formatClock(nextEntry.start_time) }} –
          {{ nextEntry.end_time ? formatClock(nextEntry.end_time) : 'Läuft' }}
        </div>
      </template>
      <div
        v-else
        class="text-xs text-text-muted italic py-1"
      >
        Kein nachfolgender Eintrag
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { TimelineEntryDto } from '../../api/types'
import { formatDurationDisplay, parseUtcMs } from '../../composables/timeDurationHelpers'
import {
  computeBoundaryGapSeconds,
  getEntryDisplayTitle,
} from '../composables/timeEntryContextHelpers'

const props = defineProps<{
  startTime: string
  endTime: string | null
  previousEntry: TimelineEntryDto | null
  nextEntry: TimelineEntryDto | null
}>()

defineEmits<{
  'snap-previous': []
  'snap-next': []
}>()

const buildStatus = (gapSeconds: number) => {
  if (Math.abs(gapSeconds) < 60) {
    return { label: 'Nahtlos', tone: 'success' as const, gapSeconds: 0 }
  }
  if (gapSeconds < 0) {
    return {
      label: `Überschneidung ${formatDurationDisplay(Math.abs(gapSeconds), false)}`,
      tone: 'danger' as const,
      gapSeconds,
    }
  }
  return {
    label: `Lücke ${formatDurationDisplay(gapSeconds, false)}`,
    tone: 'neutral' as const,
    gapSeconds,
  }
}

const prevStatus = computed(() => {
  if (!props.previousEntry?.end_time) return null
  return buildStatus(computeBoundaryGapSeconds(props.previousEntry.end_time, props.startTime))
})

const nextStatus = computed(() => {
  if (!props.nextEntry || !props.endTime) return null
  return buildStatus(computeBoundaryGapSeconds(props.endTime, props.nextEntry.start_time))
})

const formatClock = (iso: string) =>
  new Date(parseUtcMs(iso)).toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  })
</script>
