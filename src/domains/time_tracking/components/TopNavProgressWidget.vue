<template>
  <div>
    <AppTooltip :text="tooltipText">
      <div
        role="button"
        tabindex="0"
        class="flex items-center px-3 cursor-pointer select-none group rounded-lg py-0.5 hover:bg-surface-hover/60 transition"
        @click="adjustmentDialogOpen = true"
        @keydown.enter.prevent="adjustmentDialogOpen = true"
        @keydown.space.prevent="adjustmentDialogOpen = true"
      >
        <!-- Circular progress ring -->
        <div class="relative w-11 h-11 flex items-center justify-center">
          <svg
            class="w-11 h-11 transform -rotate-90"
            viewBox="0 0 44 44"
          >
            <!-- Track -->
            <circle
              cx="22"
              cy="22"
              r="18"
              stroke="currentColor"
              stroke-width="3.5"
              fill="none"
              class="text-border"
            />
            <!-- Progress Indicator -->
            <circle
              cx="22"
              cy="22"
              r="18"
              stroke="currentColor"
              stroke-width="3.5"
              fill="none"
              :stroke-dasharray="circumference"
              :stroke-dashoffset="strokeDashoffset"
              stroke-linecap="round"
              :class="[
                'transition-all duration-500 ease-out',
                isOvertimeToday ? 'text-success' : 'text-primary'
              ]"
            />
          </svg>
          <span
            class="absolute text-[10px] font-bold text-center px-1 rounded-full text-text-main"
          >
            {{ displayText }}
          </span>
        </div>

        <!-- Details -->
        <div class="ml-3 hidden sm:flex flex-col justify-center leading-tight">
          <div class="flex items-center justify-end text-xs font-bold gap-1">
            <span class="text-primary">{{ formatDuration(totalWorkedSeconds) }}</span>
            <span class="text-text-muted/60">/</span>
            <span class="text-text-muted">{{ formattedTarget }}</span>
          </div>
          <span
            v-if="isEnabled"
            class="text-[10px] text-text-muted text-right tracking-tight"
          >
            Saldo: {{ formattedBalance }}
          </span>
        </div>
      </div>
    </AppTooltip>

    <DayAdjustmentDialog
      v-model:open="adjustmentDialogOpen"
      :initial-date="todayDateStr"
      :existing-adjustment="todayAdjustment"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import {
  getDayAdjustmentsInRange,
  getTodayTimeEntries,
  type DayAdjustment,
  type TimelineEntryDto,
} from '../api';
import { useSettings } from '../../setting/composables/useSettings';
import { useOvertime } from '../composables/useOvertime';
import {
  DAY_ADJUSTMENTS_UPDATED_EVENT,
  formatTargetMinutes,
  getBaseTargetHoursForWeekday,
  getEffectiveTargetHours,
} from '../composables/dayAdjustmentHelpers';
import { computeNetWorkedSeconds, formatDurationDisplay } from '../composables/timeDurationHelpers';
import * as E from 'fp-ts/Either';
import moment from 'moment';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';
import DayAdjustmentDialog from './DayAdjustmentDialog.vue';

const { balanceSeconds, isEnabled, fetchBalance, formattedBalance } = useOvertime();
const { settings, loadSettings } = useSettings();

const fetchedEntries = ref<TimelineEntryDto[]>([]);
const todayAdjustment = ref<DayAdjustment | null>(null);
const adjustmentDialogOpen = ref(false);
const nowMs = ref(Date.now());
const todayDateStr = computed(() => moment().format('YYYY-MM-DD'));
const showSeconds = computed(() => settings.value.show_seconds === 'true');
let refreshInterval: number;
let tickInterval: number;

const targetIsoWeekday = computed(() => moment().isoWeekday());
const targetHours = computed(() => {
  const base = getBaseTargetHoursForWeekday(settings.value, targetIsoWeekday.value);
  return getEffectiveTargetHours(base, todayAdjustment.value);
});
const formattedTarget = computed(() => formatTargetMinutes(targetHours.value * 60));

const totalWorkedSeconds = computed(() =>
  fetchedEntries.value.reduce((total, entry) => total + computeNetWorkedSeconds(entry, nowMs.value), 0)
);
const targetSeconds = computed(() => targetHours.value * 3600);
const isOvertimeToday = computed(() => targetSeconds.value > 0 && totalWorkedSeconds.value >= targetSeconds.value);

const displayPercentage = computed(() => {
  if (targetSeconds.value === 0) return 100;
  if (!isOvertimeToday.value) return (totalWorkedSeconds.value / targetSeconds.value) * 100;
  const over = totalWorkedSeconds.value - targetSeconds.value;
  return Math.min(100, (over / targetSeconds.value) * 100) || 100;
});

const circumference = 2 * Math.PI * 18;
const strokeDashoffset = computed(() =>
  circumference - (Math.min(100, Math.max(0, displayPercentage.value)) / 100) * circumference
);

const formatDuration = (totalSeconds: number) =>
  formatDurationDisplay(totalSeconds, showSeconds.value);

const displayText = computed(() => {
  if (isOvertimeToday.value) return `+${formatDurationDisplay(totalWorkedSeconds.value - targetSeconds.value, false)}`;
  if (targetSeconds.value === 0) return '100%';
  return `${Math.round((totalWorkedSeconds.value / targetSeconds.value) * 100)}%`;
});

const tooltipText = computed(() => {
  let txt = `Heute gearbeitet: ${formatDuration(totalWorkedSeconds.value)} von ${formattedTarget.value}`;
  if (isEnabled.value && balanceSeconds.value !== null) txt += `\nGesamtsaldo: ${formattedBalance.value}`;
  return `${txt}\nKlicken, um Soll-Zeit anzupassen`;
});

const loadData = async () => {
  const todayStr = todayDateStr.value;
  const [, entriesRes, adjRes] = await Promise.all([
    loadSettings(),
    getTodayTimeEntries()(),
    getDayAdjustmentsInRange(todayStr, todayStr)(),
  ]);
  if (E.isRight(entriesRes)) fetchedEntries.value = entriesRes.right;
  if (E.isRight(adjRes)) todayAdjustment.value = adjRes.right[0] ?? null;
  nowMs.value = Date.now();
  void fetchBalance();
};

const handleTimerUpdate = () => { void loadData(); };
const EVENTS = ['timer-updated', 'timer-started', 'timer-stopped', DAY_ADJUSTMENTS_UPDATED_EVENT];

onMounted(() => {
  void loadData();
  refreshInterval = window.setInterval(handleTimerUpdate, 60000);
  tickInterval = window.setInterval(() => { nowMs.value = Date.now(); }, 1000);
  EVENTS.forEach((ev) => window.addEventListener(ev, handleTimerUpdate));
});

onUnmounted(() => {
  clearInterval(refreshInterval);
  clearInterval(tickInterval);
  EVENTS.forEach((ev) => window.removeEventListener(ev, handleTimerUpdate));
});
</script>
