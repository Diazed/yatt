<template>
  <div class="flex flex-wrap items-center gap-2">
    <div
      role="group"
      aria-label="Zeitabschnitt"
      class="inline-flex items-center h-8 p-0.5 rounded-lg border border-border bg-surface-variant/40"
    >
      <button
        v-for="option in UNIT_OPTIONS"
        :key="option.value"
        type="button"
        :aria-pressed="unit === option.value"
        :disabled="loading"
        :class="[
          'h-7 px-2.5 rounded-md text-xs transition cursor-pointer disabled:opacity-50',
          unit === option.value
            ? 'bg-surface text-text-main font-semibold shadow-xs'
            : 'text-text-muted font-medium hover:text-text-main',
        ]"
        @click="emit('select-unit', option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="inline-flex items-center gap-1">
      <button
        type="button"
        aria-label="Vorheriger Zeitabschnitt"
        :disabled="loading"
        class="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface text-text-muted hover:text-text-main hover:border-primary/50 transition cursor-pointer disabled:opacity-50"
        @click="emit('step', -1)"
      >
        <ChevronLeft class="w-4 h-4" />
      </button>

      <div class="min-w-[190px]">
        <AppDateRangePicker
          :start-date="startDate"
          :end-date="endDate"
          :active-preset="activePreset"
          :display-label="periodLabel"
          @select-range="(s, e, p) => emit('select-range', s, e, p)"
        />
      </div>

      <button
        type="button"
        aria-label="Nächster Zeitabschnitt"
        :disabled="loading"
        class="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface text-text-muted hover:text-text-main hover:border-primary/50 transition cursor-pointer disabled:opacity-50"
        @click="emit('step', 1)"
      >
        <ChevronRight class="w-4 h-4" />
      </button>
    </div>

    <button
      v-if="!isCurrent"
      type="button"
      aria-label="Zum aktuellen Zeitabschnitt"
      :disabled="loading"
      class="h-8 px-2.5 inline-flex items-center rounded-lg border border-primary/30 bg-primary/10 text-xs font-medium text-primary hover:bg-primary/15 transition cursor-pointer disabled:opacity-50"
      @click="emit('jump-current')"
    >
      Aktuell
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import AppDateRangePicker from '../../../../shared/ui/AppDateRangePicker.vue'
import {
  formatReportingPeriodLabel,
  isCurrentReportingPeriod,
  type ReportingPeriodUnit,
} from '../composables/reportingPeriodHelpers'

type PeriodUnitChoice = 'day' | 'week' | 'month'

const UNIT_OPTIONS: { value: PeriodUnitChoice; label: string }[] = [
  { value: 'day', label: 'Tag' },
  { value: 'week', label: 'Woche' },
  { value: 'month', label: 'Monat' },
]

const props = defineProps<{
  unit: ReportingPeriodUnit
  startDate: Date
  endDate: Date
  activePreset: string
  loading?: boolean
}>()

const emit = defineEmits<{
  'select-unit': [unit: PeriodUnitChoice]
  step: [direction: -1 | 1]
  'jump-current': []
  'select-range': [start: Date, end: Date, preset: string]
}>()

const periodLabel = computed(() =>
  formatReportingPeriodLabel(props.unit, props.startDate, props.endDate)
)

const isCurrent = computed(() =>
  isCurrentReportingPeriod(props.unit, props.startDate, props.endDate)
)
</script>
