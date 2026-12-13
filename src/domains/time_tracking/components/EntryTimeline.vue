<template>
  <div class="w-full">
    <div
      v-if="groupedEntries.length === 0"
      class="card p-8 text-center text-text-muted text-sm font-medium"
    >
      Noch keine Zeiteinträge vorhanden.
    </div>

    <div
      v-else
      class="space-y-4"
    >
      <div
        v-for="group in groupedEntries"
        :key="group.date"
        class="card overflow-hidden"
      >
        <!-- Accordion Header -->
        <button
          class="w-full px-5 py-3.5 bg-surface hover:bg-surface-hover/50 flex items-center justify-between border-b border-border/50 text-left transition select-none cursor-pointer"
          @click="toggleGroup(group.date)"
        >
          <div class="flex items-center gap-4 flex-1 min-w-0">
            <!-- Date title -->
            <div class="flex items-center gap-2 font-bold text-sm text-text-main w-32 shrink-0">
              <Calendar class="w-4 h-4 text-primary" />
              <span>{{ group.date }}</span>
            </div>

            <!-- Daily progress bar -->
            <div class="flex-1 mx-2">
              <daily-progress-bar
                :entries="group.entries"
                :date="group.dateObj"
                slim
              />
            </div>
          </div>

          <!-- Total stats & Chevron -->
          <div class="flex items-center gap-4 ml-4 shrink-0">
            <div class="flex items-center gap-3 text-xs font-medium">
              <span class="flex items-center gap-1 text-primary">
                <Briefcase class="w-3.5 h-3.5" />
                {{ formatSecs(group.totalWorkedSeconds) }}
              </span>
              <span
                v-if="group.totalPauseSeconds > 0"
                class="flex items-center gap-1 text-warning"
              >
                <Pause class="w-3.5 h-3.5" />
                {{ formatSecs(group.totalPauseSeconds) }}
              </span>
            </div>

            <ChevronDown
              :class="[
                'w-4 h-4 text-text-muted transition-transform duration-200',
                isGroupExpanded(group.date) ? 'rotate-180' : ''
              ]"
            />
          </div>
        </button>

        <!-- Accordion Body: Timeline items -->
        <div
          v-if="isGroupExpanded(group.date)"
          class="px-5 py-4 bg-surface/50"
        >
          <time-entry-card
            v-for="entry in group.entries"
            :key="entry.id"
            :entry="entry"
            :all-entries="flatEntries"
            @updated="loadTimeline"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { getTimelineEntries, type TimelineEntryDto } from '../api';
import { useSettings } from '../../setting/composables/useSettings';
import {
  computeNetWorkedSeconds,
  computePauseSeconds,
  formatDurationDisplay,
} from '../composables/timeDurationHelpers';
import TimeEntryCard from '../time_entry/components/TimeEntryCard.vue';
import DailyProgressBar from './DailyProgressBar.vue';
import * as E from 'fp-ts/Either';
import { Calendar, Briefcase, Pause, ChevronDown } from 'lucide-vue-next';

interface GroupedEntries {
  date: string;
  dateObj: Date;
  entries: TimelineEntryDto[];
  totalWorkedSeconds: number;
  totalPauseSeconds: number;
}

const { settings, loadSettings } = useSettings();
const showSeconds = computed(() => settings.value.show_seconds === 'true');
const rawGroups = ref<GroupedEntries[]>([]);
const expandedGroups = ref<Set<string>>(new Set(['Heute']));
const flatEntries = ref<TimelineEntryDto[]>([]);

const sortGroupEntries = (entries: TimelineEntryDto[], order: string): TimelineEntryDto[] => {
  return [...entries].sort((a, b) => {
    const aRunning = a.end_time === null;
    const bRunning = b.end_time === null;
    if (order !== 'asc' && aRunning !== bRunning) return aRunning ? -1 : 1;
    const diff = new Date(`${a.start_time}Z`).getTime() - new Date(`${b.start_time}Z`).getTime();
    return order === 'asc' ? diff : -diff;
  });
};

const groupedEntries = computed<GroupedEntries[]>(() => {
  const order = settings.value.timeline_sort_order || 'desc';
  return rawGroups.value.map((group) => ({
    ...group,
    entries: sortGroupEntries(group.entries, order),
  }));
});

const isGroupExpanded = (date: string) => expandedGroups.value.has(date);

const toggleGroup = (date: string) => {
  if (expandedGroups.value.has(date)) {
    expandedGroups.value.delete(date);
  } else {
    expandedGroups.value.add(date);
  }
};

const formatSecs = (secs: number) => formatDurationDisplay(secs, showSeconds.value);

const loadTimeline = async () => {
  const result = await getTimelineEntries(50)();
  if (E.isRight(result)) {
    const entries = result.right;
    flatEntries.value = entries;
    const groups: Record<string, { date: string; dateObj: Date; entries: TimelineEntryDto[] }> = {};

    entries.forEach((entry) => {
      const dateObj = new Date(entry.start_time + 'Z');
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      let dateStr = dateObj.toLocaleDateString();
      if (dateObj.toDateString() === today.toDateString()) {
        dateStr = 'Heute';
      } else if (dateObj.toDateString() === yesterday.toDateString()) {
        dateStr = 'Gestern';
      }

      if (!groups[dateStr]) {
        groups[dateStr] = { date: dateStr, dateObj, entries: [] };
      }
      groups[dateStr].entries.push(entry);
    });

    const nowMs = Date.now();
    rawGroups.value = Object.keys(groups).map((dateStr) => {
      let totalWorkedSeconds = 0;
      let totalPauseSeconds = 0;

      groups[dateStr].entries.forEach((entry) => {
        totalPauseSeconds += computePauseSeconds(entry.pauses, nowMs).totalSeconds;
        totalWorkedSeconds += computeNetWorkedSeconds(entry, nowMs);
      });

      return {
        date: dateStr,
        dateObj: groups[dateStr].dateObj,
        entries: groups[dateStr].entries,
        totalWorkedSeconds,
        totalPauseSeconds,
      };
    });
  }
};

onMounted(() => {
  void loadSettings();
  loadTimeline();
  window.addEventListener('timer-stopped', loadTimeline);
  window.addEventListener('timer-started', loadTimeline);
  window.addEventListener('timer-updated', loadTimeline);
});

onUnmounted(() => {
  window.removeEventListener('timer-stopped', loadTimeline);
  window.removeEventListener('timer-started', loadTimeline);
  window.removeEventListener('timer-updated', loadTimeline);
});
</script>
