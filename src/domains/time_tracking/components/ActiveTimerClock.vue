<template>
  <div
    class="clock-root justify-self-center shrink-0"
    :style="{ '--clock-accent': pauseAccentVar }"
  >
    <AppTooltip :text="isPaused ? pauseBadgeTooltip : (estimateTooltip || 'Aktive Laufzeit')">
      <button
        type="button"
        :tabindex="isPaused ? 0 : -1"
        :aria-label="isPaused ? (activePauseCountsAsWork ? 'Zählt als Arbeitszeit' : 'Wird abgezogen') : 'Aktive Laufzeit'"
        :class="[
          'clock-shell font-mono tabular-nums overflow-hidden',
          isPaused ? 'clock-shell-paused cursor-pointer' : 'cursor-default',
          clockInnerClass,
        ]"
        @click="isPaused && $emit('toggle-pause-type')"
      >
        <!-- True 360° SVG perimeter progress border -->
        <svg
          v-if="estimateState !== 'none'"
          :class="[
            'clock-progress-svg pointer-events-none absolute inset-0 w-full h-full overflow-visible',
            isPaused ? 'opacity-0' : 'opacity-100',
          ]"
          aria-hidden="true"
        >
          <rect
            x="1.25"
            y="1.25"
            width="calc(100% - 2.5px)"
            height="calc(100% - 2.5px)"
            rx="9"
            ry="9"
            fill="none"
            stroke="var(--color-border)"
            stroke-width="2.5"
          />
          <rect
            x="1.25"
            y="1.25"
            width="calc(100% - 2.5px)"
            height="calc(100% - 2.5px)"
            rx="9"
            ry="9"
            fill="none"
            :stroke="ringColor"
            stroke-width="2.5"
            stroke-linecap="round"
            pathLength="100"
            stroke-dasharray="100"
            :stroke-dashoffset="100 - progressPercent"
            class="transition-[stroke-dashoffset,stroke] duration-300"
          />
        </svg>

        <!-- Running work timer layer -->
        <span
          :class="['clock-layer clock-layer-running gap-2', isPaused && 'clock-layer-running-hidden']"
          :aria-hidden="isPaused"
        >
          <Clock
            class="w-3.5 h-3.5 shrink-0"
            :class="workPillIconClass"
          />
          <span class="text-sm font-bold tracking-tight leading-none">{{ formattedDuration }}</span>
          <span
            v-if="estimateLabel && !overtimeText"
            class="text-[11px] text-text-muted whitespace-nowrap leading-none"
          >
            / {{ estimateLabel }}
          </span>
          <span
            v-if="overtimeText"
            class="text-[11px] font-semibold text-danger whitespace-nowrap leading-none"
          >
            {{ overtimeText }}
          </span>
        </span>

        <!-- Active pause layer -->
        <span
          :class="['clock-layer clock-layer-paused gap-1.5', isPaused && 'clock-layer-paused-visible']"
          :aria-hidden="!isPaused"
        >
          <span class="clock-icon-slot shrink-0">
            <Coffee
              :class="['clock-icon-item w-3.5 h-3.5', activePauseCountsAsWork ? 'clock-icon-visible' : 'clock-icon-hidden']"
            />
            <Pause
              :class="['clock-icon-item w-3.5 h-3.5', !activePauseCountsAsWork ? 'clock-icon-visible' : 'clock-icon-hidden']"
            />
          </span>
          <span class="inline-flex items-center text-sm font-bold tracking-tight leading-none">
            <span
              class="clock-minus-sign"
              :class="{ 'clock-minus-sign-hidden': activePauseCountsAsWork }"
              aria-hidden="true"
            >−</span>
            <span>{{ formattedPauseDuration }}</span>
          </span>
        </span>
      </button>
    </AppTooltip>

    <!-- Work-timer pill gliding smoothly beneath the clock -->
    <div
      :class="['clock-subpill-anchor', isPaused && 'clock-subpill-visible']"
      :aria-hidden="!isPaused"
    >
      <AppTooltip :text="estimateTooltip || 'Bisherige Arbeitszeit'">
        <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface border border-border shadow-sm font-mono text-[10px] font-medium text-text-muted tabular-nums leading-none whitespace-nowrap">
          <Clock
            class="w-2.5 h-2.5 shrink-0"
            :class="workPillIconClass"
          />
          <span class="text-text-main">{{ formattedDuration }}</span>
          <span
            v-if="estimateLabel && !overtimeText"
            class="text-text-muted/80"
          >
            / {{ estimateLabel }}
          </span>
          <span
            v-if="overtimeText"
            class="font-semibold text-danger"
          >
            {{ overtimeText }}
          </span>
        </div>
      </AppTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Clock, Coffee, Pause } from 'lucide-vue-next'
import AppTooltip from '../../../shared/ui/AppTooltip.vue'
import type { EstimateClockState } from '../composables/useActiveTodoEstimate'
import './activeTimerClock.css'

const props = defineProps<{
  formattedDuration: string
  formattedPauseDuration: string
  isPaused: boolean
  activePauseCountsAsWork?: boolean
  estimateState: EstimateClockState
  progressPercent: number
  estimateLabel: string
  overtimeText: string
  estimateTooltip: string
}>()

defineEmits<{
  (e: 'toggle-pause-type'): void
}>()

const pauseAccentVar = computed(() => (props.activePauseCountsAsWork ? 'var(--color-success)' : 'var(--color-warning)'))
const pauseBadgeTooltip = computed(() =>
  props.activePauseCountsAsWork
    ? 'Zählt als Arbeitszeit · Klicken, um Pause abzuziehen'
    : 'Wird von der Arbeitszeit abgezogen · Klicken, um als Arbeitszeit zu werten'
)
const RING_COLORS: Record<Exclude<EstimateClockState, 'none'>, string> = {
  overtime: 'var(--color-danger)', warning: 'var(--color-warning)', normal: 'var(--color-primary)',
}
const ringColor = computed(() => (props.estimateState === 'none' ? 'transparent' : RING_COLORS[props.estimateState]))

const clockInnerClass = computed(() => {
  if (props.isPaused) {
    return props.activePauseCountsAsWork
      ? 'bg-success/12 hover:bg-success/18 border border-success/35 text-success'
      : 'bg-warning/12 hover:bg-warning/18 border border-warning/35 text-warning'
  }
  if (props.estimateState === 'overtime') return 'bg-danger/5 text-danger'
  if (props.estimateState === 'warning') return 'bg-warning/5 text-warning'
  if (props.estimateState === 'normal') return 'bg-surface-variant/80 text-text-main'
  return 'bg-surface-variant/80 border border-border text-text-main'
})

const workPillIconClass = computed(() => {
  if (props.estimateState === 'overtime') return 'text-danger'
  if (props.estimateState === 'warning') return 'text-warning'
  return 'text-primary'
})
</script>
