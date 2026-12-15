<template>
  <AppDialog
    v-model:open="show"
    max-width="2xl"
    title="Eintrag spalten"
  >
    <template #header-prefix>
      <div class="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
        <Split class="w-4 h-4" />
      </div>
    </template>

    <div
      v-if="originalEntry"
      class="space-y-4"
    >
      <!-- Hero Header Card -->
      <div class="px-3.5 py-3 bg-surface-variant/30 rounded-xl border border-border/80 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5 min-w-0">
          <span
            v-if="originalEntry.activity_color"
            class="w-3 h-3 rounded-full border border-black/10 shrink-0"
            :style="{ backgroundColor: originalEntry.activity_color }"
          />
          <div class="min-w-0">
            <div class="font-semibold text-sm text-text-main flex items-center gap-1.5 flex-wrap">
              <template v-if="originalEntry.project_name">
                <span class="text-text-muted font-normal">{{ originalEntry.project_name }}</span>
                <span class="text-text-muted font-normal">/</span>
              </template>
              <span>{{ originalEntry.activity_name }}</span>
              <TodoBadge
                v-if="originalEntry.todo_title"
                :title="originalEntry.todo_title"
                :gitlab-iid="originalEntry.todo_gitlab_iid"
              />
            </div>
            <div class="flex items-center gap-2 text-xs text-text-muted font-mono tabular-nums mt-1">
              <span>{{ formatTime(originalEntry.start_time) }} – {{ formatTime(originalEntry.end_time) }}</span>
              <span class="px-1.5 py-0.5 rounded bg-surface border border-border/70 text-[11px] font-medium text-text-main">
                {{ formatDurationDisplay(originalDurationSeconds, showSeconds) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Interactive Timeline Bar -->
      <SplitTimelineBar
        :segments="segments"
        :original-date="originalDate"
        :orig-spans-midnight="origSpansMidnight"
        :previous-entry="previousEntry"
        :next-entry="nextEntry"
        @move-divider="moveSplitDivider"
        @shift-segment="shiftSegment"
        @update-edge="onUpdateEdge"
      />

      <div
        v-if="hasOverlapError"
        class="flex items-center gap-2 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs font-medium"
      >
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>Die konfigurierten Abschnitte überschneiden sich!</span>
      </div>
      <div
        v-else-if="hasExternalOverlapError"
        class="flex items-center gap-2 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-xs font-medium"
      >
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span>Die neuen Zeiten überschneiden sich mit einem angrenzenden Zeiteintrag in der Historie.</span>
      </div>
      <div
        v-else-if="hasOutOFRangeWarning"
        class="flex items-center gap-2 p-3 bg-warning/10 border border-warning/30 rounded-xl text-warning text-xs font-medium"
      >
        <AlertTriangle class="w-4 h-4 shrink-0" />
        <span>Die neuen Zeiten liegen außerhalb des ursprünglichen Zeitrahmens.</span>
      </div>

      <!-- Segments -->
      <div class="segments-container max-h-[45vh] overflow-y-auto space-y-2 pr-1">
        <template
          v-for="(segIdx, renderPos) in displayIndices"
          :key="segments[segIdx].id"
        >
          <split-entry-segment-card
            v-model:segment="segments[segIdx]"
            :index="segIdx"
            :is-first="segIdx === 0"
            :is-last="segIdx === segments.length - 1"
            :can-remove="segments.length > 1"
            @insert-after="insertSegmentAfter(segIdx)"
            @remove="removeSegment(segIdx)"
            @snap-start="snapStart(segIdx)"
            @snap-end="snapEnd(segIdx)"
            @update-start="updateSegmentStart(segIdx)"
            @update-end="updateSegmentEnd(segIdx)"
            @update-duration="updateDuration(segIdx)"
            @add-pause="addPause(segIdx)"
            @drag-start="draggedSegIdx = segIdx"
            @drop="onDropSegment(segIdx)"
          />

          <!-- Gap Pill -->
          <div
            v-if="renderPos < displayIndices.length - 1 && getGap(isAsc ? segIdx : segIdx - 1) > 0"
            class="flex justify-center my-1.5"
          >
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums bg-surface-variant/70 text-text-muted border border-border/80">
              Lücke: {{ formatDurationDisplay(getGap(isAsc ? segIdx : segIdx - 1), showSeconds) }}
            </span>
          </div>
        </template>
      </div>
    </div>

    <template #footer>
      <AppButton
        variant="ghost"
        size="sm"
        @click="close"
      >
        Abbrechen
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        :loading="loading"
        :disabled="hasOverlapError || hasExternalOverlapError || !isValid"
        @click="save"
      >
        Speichern
      </AppButton>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import moment from 'moment'
import { AlertCircle, AlertTriangle, Split } from 'lucide-vue-next'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import AppButton from '../../../../shared/ui/AppButton.vue'
import SplitEntrySegmentCard from './SplitEntrySegmentCard.vue'
import SplitTimelineBar from './SplitTimelineBar.vue'
import TodoBadge from '../../components/TodoBadge.vue'
import { useSettings } from '../../../setting/composables/useSettings'
import { formatDurationDisplay, parseUtcMs } from '../../composables/timeDurationHelpers'
import { useSplitEntry } from '../composables/useSplitEntry'

const emit = defineEmits(['updated'])
const { settings } = useSettings()
const showSeconds = computed(() => settings.value.show_seconds === 'true')
const isAsc = computed(() => (settings.value.timeline_sort_order || 'desc') === 'asc')
const draggedSegIdx = ref<number | null>(null)
const {
  show, loading, originalEntry, originalDate, previousEntry, nextEntry, segments,
  open, close, save, updateSegmentStart, updateSegmentEnd, updateDuration, snapStart, snapEnd,
  insertSegmentAfter, removeSegment, addPause, moveSplitDivider, shiftSegment, swapSegmentContent,
  getGap, hasOverlapError, hasExternalOverlapError, hasOutOFRangeWarning, isValid,
} = useSplitEntry(() => emit('updated'))

const displayIndices = computed(() => {
  const indices = segments.value.map((_, i) => i)
  return isAsc.value ? indices : indices.reverse()
})

const origSpansMidnight = computed(() =>
  Boolean(
    originalEntry.value?.end_time &&
      moment(`${originalEntry.value.start_time}Z`).format('YYYY-MM-DD') !==
        moment(`${originalEntry.value.end_time}Z`).format('YYYY-MM-DD')
  )
)

const onUpdateEdge = (idx: number, edge: 'start' | 'end', newTimeStr: string) => {
  if (!segments.value[idx]) return
  segments.value[idx][edge] = newTimeStr
  if (edge === 'start') updateSegmentStart(idx)
  else updateSegmentEnd(idx)
}

const onDropSegment = (targetIdx: number) => {
  if (draggedSegIdx.value !== null && draggedSegIdx.value !== targetIdx) {
    swapSegmentContent(draggedSegIdx.value, targetIdx)
  }
  draggedSegIdx.value = null
}

const formatTime = (isoString?: string | null) => {
  if (!isoString) return 'Jetzt'
  return moment(`${isoString}Z`).format(showSeconds.value ? 'HH:mm:ss' : 'HH:mm')
}

const originalDurationSeconds = computed(() => {
  if (!originalEntry.value) return 0
  const startMs = parseUtcMs(originalEntry.value.start_time)
  const endMs = originalEntry.value.end_time ? parseUtcMs(originalEntry.value.end_time) : Date.now()
  return Math.max(0, Math.floor((endMs - startMs) / 1000))
})

defineExpose({ open })
</script>
