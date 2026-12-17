<template>
  <div class="w-full">
    <div
      v-if="groupedEntries.length === 0"
      class="card p-8 text-center text-text-muted text-sm font-medium space-y-3"
    >
      <p>Noch keine Zeiteinträge vorhanden.</p>
      <AppButton
        size="sm"
        variant="primary"
        @click="openCreate()"
      >
        <Plus class="w-3.5 h-3.5" />
        <span>Zeitblock einfügen</span>
      </AppButton>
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
        <div
          class="w-full px-5 py-3.5 bg-surface hover:bg-surface-hover/50 flex items-center justify-between gap-2 border-b border-border/50 transition cursor-pointer select-none"
          @click="toggleGroup(group.date)"
        >
          <div class="flex items-center justify-between flex-1 min-w-0">
            <div class="flex items-center gap-4 flex-1 min-w-0">
              <div class="flex items-center gap-2 font-bold text-sm text-text-main min-w-40 shrink-0 whitespace-nowrap">
                <Calendar class="w-4 h-4 text-primary shrink-0" />
                <span class="whitespace-nowrap">{{ group.date }}</span>
              </div>

              <div class="flex-1 min-w-0 mx-2">
                <daily-progress-bar
                  :entries="group.entries"
                  :date="group.dateObj"
                  slim
                />
              </div>
            </div>

            <div class="flex items-center gap-3 ml-4 text-xs font-medium shrink-0">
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
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <AppTooltip text="Zeitblock einfügen">
              <button
                type="button"
                aria-label="Zeitblock einfügen"
                class="p-1.5 rounded-lg text-text-muted hover:text-primary hover:bg-primary/10 transition cursor-pointer"
                @click.stop="openCreateForDay(group)"
              >
                <Plus class="w-4 h-4" />
              </button>
            </AppTooltip>
            <button
              type="button"
              aria-label="Tag ein- oder ausklappen"
              :aria-expanded="isGroupExpanded(group.date)"
              class="p-1.5 rounded-lg text-text-muted hover:text-text-main transition cursor-pointer"
              @click.stop="toggleGroup(group.date)"
            >
              <ChevronDown
                :class="[
                  'w-4 h-4 transition-transform duration-200',
                  isGroupExpanded(group.date) ? 'rotate-180' : ''
                ]"
              />
            </button>
          </div>
        </div>

        <!-- Accordion Body: Timeline items -->
        <div
          v-if="isGroupExpanded(group.date)"
          class="px-5 py-4 bg-surface/50"
        >
          <time-entry-card
            v-for="(entry, idx) in group.entries"
            :key="entry.id"
            :entry="entry"
            :all-entries="flatEntries"
            :is-first="idx === 0"
            :is-last="idx === group.entries.length - 1"
            :has-gap-above="idx > 0 && hasTimelineGapBetween(group.entries[idx - 1], entry, sortOrder)"
            :has-gap-below="idx < group.entries.length - 1 && hasTimelineGapBetween(entry, group.entries[idx + 1], sortOrder)"
            @insert-after="handleInsertAfter"
            @updated="loadTimeline"
          />
        </div>
      </div>
    </div>

    <TimeEntryCreateDialog
      ref="createDialogRef"
      @created="loadTimeline"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import * as E from 'fp-ts/Either'
import { Briefcase, Calendar, ChevronDown, Pause, Plus } from 'lucide-vue-next'
import AppButton from '../../../shared/ui/AppButton.vue'
import AppTooltip from '../../../shared/ui/AppTooltip.vue'
import { getTimelineEntries, type TimelineEntryDto } from '../api'
import { useSettings } from '../../setting/composables/useSettings'
import { formatDurationDisplay, parseUtcMs } from '../composables/timeDurationHelpers'
import { buildTimelineGroups, hasTimelineGapBetween, type TimelineEntryGroup } from '../time_entry/composables/entryTimelineHelpers'
import TimeEntryCard from '../time_entry/components/TimeEntryCard.vue'
import TimeEntryCreateDialog from '../time_entry/components/TimeEntryCreateDialog.vue'
import DailyProgressBar from './DailyProgressBar.vue'

const { settings, loadSettings } = useSettings()
const showSeconds = computed(() => settings.value.show_seconds === 'true')
const nowMs = ref(Date.now())
let tickInterval: number | null = null
const expandedGroups = ref<Set<string>>(new Set(['Heute']))
const flatEntries = ref<TimelineEntryDto[]>([])
const createDialogRef = ref<InstanceType<typeof TimeEntryCreateDialog> | null>(null)

const sortOrder = computed<'asc' | 'desc'>(() => (settings.value.timeline_sort_order === 'asc' ? 'asc' : 'desc'))
const groupedEntries = computed(() => buildTimelineGroups(flatEntries.value, nowMs.value, sortOrder.value))

const isGroupExpanded = (date: string) => expandedGroups.value.has(date)

const toggleGroup = (date: string) => {
  if (expandedGroups.value.has(date)) {
    expandedGroups.value.delete(date)
  } else {
    expandedGroups.value.add(date)
  }
}

const formatSecs = (secs: number) => formatDurationDisplay(secs, showSeconds.value)

const openCreate = (opts?: { startTime?: string; endTime?: string }) => {
  createDialogRef.value?.open({ ...opts, allEntries: flatEntries.value })
}

const openCreateForDay = (group: TimelineEntryGroup) => {
  const finished = group.entries.filter((e) => e.end_time)
  const latest = finished.sort((a, b) => parseUtcMs(b.end_time!) - parseUtcMs(a.end_time!))[0]
  if (latest?.end_time) {
    const endMs = parseUtcMs(latest.end_time) + 30 * 60000
    return openCreate({ startTime: latest.end_time, endTime: new Date(endMs).toISOString().slice(0, 19) })
  }
  if (group.date === 'Heute') return openCreate()
  const d = new Date(group.dateObj)
  d.setHours(9, 0, 0, 0)
  openCreate({ startTime: d.toISOString().slice(0, 19), endTime: new Date(d.getTime() + 30 * 60000).toISOString().slice(0, 19) })
}

const handleInsertAfter = (entry: TimelineEntryDto) => {
  if (!entry.end_time) return
  const startMs = parseUtcMs(entry.end_time)
  const endMs = startMs + 30 * 60000
  openCreate({
    startTime: entry.end_time,
    endTime: new Date(endMs).toISOString().slice(0, 19),
  })
}

const loadTimeline = async () => {
  const result = await getTimelineEntries(50)()
  if (E.isRight(result)) {
    flatEntries.value = result.right
    nowMs.value = Date.now()
  }
}

onMounted(() => {
  void loadSettings()
  void loadTimeline()
  tickInterval = window.setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
  window.addEventListener('timer-stopped', loadTimeline)
  window.addEventListener('timer-started', loadTimeline)
  window.addEventListener('timer-updated', loadTimeline)
  window.addEventListener('timeline-updated', loadTimeline)
})

onUnmounted(() => {
  if (tickInterval !== null) {
    clearInterval(tickInterval)
    tickInterval = null
  }
  window.removeEventListener('timer-stopped', loadTimeline)
  window.removeEventListener('timer-started', loadTimeline)
  window.removeEventListener('timer-updated', loadTimeline)
  window.removeEventListener('timeline-updated', loadTimeline)
})
</script>
