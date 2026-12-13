<template>
  <div :class="slim ? '' : 'mb-4'">
    <AppTooltip text="Klicken, um Soll-Zeit / Abwesenheit anzupassen">
      <div
        role="button"
        tabindex="0"
        :class="slim ? 'cursor-pointer py-1.5 -my-1.5 rounded-md hover:opacity-85 transition' : 'cursor-pointer group rounded-lg -mx-1.5 px-1.5 py-1 transition hover:bg-surface-hover/60'"
        @click.stop="adjustmentDialogOpen = true"
        @keydown.enter.stop.prevent="adjustmentDialogOpen = true"
        @keydown.space.stop.prevent="adjustmentDialogOpen = true"
      >
        <div
          v-if="!slim"
          class="flex justify-between items-end mb-1 text-xs select-none"
        >
          <div class="flex items-center gap-2">
            <span class="text-text-muted group-hover:text-text-main font-bold uppercase tracking-wider transition-colors">
              Tagesziel <span class="mx-1 opacity-50">|</span> <span>{{ dayName }}</span>
            </span>
            <span
              v-if="dayAdjustment"
              :class="[
                'px-2 py-0.5 rounded-md text-[10px] font-semibold border',
                getAdjustmentBadgeClass(dayAdjustment),
              ]"
            >
              {{ formatAdjustmentLabel(dayAdjustment) }}
            </span>
          </div>
          <div class="font-bold flex items-center gap-1.5">
            <span class="text-primary">{{ formatDuration(totalWorkedSeconds) }}</span>
            <span class="text-text-muted/50 font-light">/</span>
            <span class="text-text-muted">{{ formattedTarget }}</span>
            <span
              :class="[
                'ml-1 px-1.5 py-0.5 rounded text-[10px] font-bold text-white',
                progressPercentage >= 100 ? 'bg-success' : 'bg-primary',
              ]"
            >
              {{ Math.round(progressPercentage) }}%
            </span>
          </div>
        </div>

        <!-- Progress bar track -->
        <div
          class="w-full bg-border/40 rounded-full flex overflow-hidden shadow-inner"
          :style="{ height: slim ? '6px' : '10px' }"
        >
          <AppTooltip
            v-for="(segment, index) in segments"
            :key="index"
            :text="segment.activityName + ': ' + formatDuration(segment.seconds)"
          >
            <div
              class="h-full transition-all duration-700 ease-out first:rounded-l-full last:rounded-r-full"
              :style="{ width: segment.percentage + '%', backgroundColor: segment.color }"
            />
          </AppTooltip>
        </div>
      </div>
    </AppTooltip>

    <DayAdjustmentDialog
      v-model:open="adjustmentDialogOpen"
      :initial-date="dateKey"
      :existing-adjustment="dayAdjustment"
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
import { getRecentlyUsedActivities, type Activity } from '../../activity/api';
import DayAdjustmentDialog from './DayAdjustmentDialog.vue';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';
import {
  DAY_ADJUSTMENTS_UPDATED_EVENT,
  formatAdjustmentLabel,
  formatTargetMinutes,
  getAdjustmentBadgeClass,
  getBaseTargetHoursForWeekday,
  getEffectiveTargetHours,
} from '../composables/dayAdjustmentHelpers';
import { computeNetWorkedSeconds, formatDurationDisplay } from '../composables/timeDurationHelpers';
import * as E from 'fp-ts/Either';
import moment from 'moment';

const props = defineProps<{
  entries?: TimelineEntryDto[];
  date?: Date;
  slim?: boolean;
}>();

const { settings, loadSettings } = useSettings();
const fetchedEntries = ref<TimelineEntryDto[]>([]);
const activities = ref<Activity[]>([]);
const dayAdjustment = ref<DayAdjustment | null>(null);
const adjustmentDialogOpen = ref(false);
const nowMs = ref(Date.now());
const showSeconds = computed(() => settings.value.show_seconds === 'true');

const actualEntries = computed(() => props.entries || fetchedEntries.value);
const dateKey = computed(() =>
  (props.date ? moment(props.date) : moment()).format('YYYY-MM-DD')
);

let refreshInterval: number;
let tickInterval: number;

const targetIsoWeekday = computed(() =>
  props.date ? moment(props.date).isoWeekday() : moment().isoWeekday()
);
const days = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const dayName = computed(() => days[targetIsoWeekday.value - 1]);

const targetHours = computed(() => {
  const base = getBaseTargetHoursForWeekday(settings.value, targetIsoWeekday.value);
  return getEffectiveTargetHours(base, dayAdjustment.value);
});
const formattedTarget = computed(() => formatTargetMinutes(targetHours.value * 60));

const totalWorkedSeconds = computed(() =>
  actualEntries.value.reduce((sum, entry) => sum + computeNetWorkedSeconds(entry, nowMs.value), 0)
);

const progressPercentage = computed(() =>
  targetHours.value === 0 ? 100 : Math.min(100, (totalWorkedSeconds.value / (targetHours.value * 3600)) * 100)
);

const segments = computed(() => {
  const targetSeconds = targetHours.value > 0 ? targetHours.value * 3600 : totalWorkedSeconds.value;
  if (targetSeconds <= 0) return [];
  return [...actualEntries.value]
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
    .map((entry) => {
      const seconds = computeNetWorkedSeconds(entry, nowMs.value);
      const activity = activities.value.find((a) => a.id === entry.activity_id);
      return {
        activityName: activity?.name || entry.activity_name || 'Unbekannt',
        seconds,
        percentage: (seconds / targetSeconds) * 100,
        color: activity?.color || entry.activity_color || '#2563eb',
      };
    });
});

const formatDuration = (totalSeconds: number): string =>
  formatDurationDisplay(totalSeconds, showSeconds.value);

const loadDayAdjustment = async () => {
  const res = await getDayAdjustmentsInRange(dateKey.value, dateKey.value)();
  if (E.isRight(res)) dayAdjustment.value = res.right[0] ?? null;
};

const refreshEntries = async () => {
  if (props.entries) return;
  const entriesRes = await getTodayTimeEntries()();
  if (E.isRight(entriesRes)) fetchedEntries.value = entriesRes.right;
};

const loadData = async () => {
  const [, activitiesRes] = await Promise.all([loadSettings(), getRecentlyUsedActivities(100)()]);
  if (E.isRight(activitiesRes)) activities.value = activitiesRes.right;
  await Promise.all([loadDayAdjustment(), refreshEntries()]);
};

const handleAdjustmentsUpdated = () => {
  void loadDayAdjustment();
};

onMounted(() => {
  void loadData();
  window.addEventListener(DAY_ADJUSTMENTS_UPDATED_EVENT, handleAdjustmentsUpdated);
  refreshInterval = window.setInterval(() => {
    void refreshEntries();
  }, 15000);
  tickInterval = window.setInterval(() => {
    nowMs.value = Date.now();
  }, 1000);
});

onUnmounted(() => {
  clearInterval(refreshInterval);
  clearInterval(tickInterval);
  window.removeEventListener(DAY_ADJUSTMENTS_UPDATED_EVENT, handleAdjustmentsUpdated);
});
</script>
