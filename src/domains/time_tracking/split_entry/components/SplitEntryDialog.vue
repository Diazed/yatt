<template>
  <base-dialog
    v-model="show"
    max-width="800px"
    title="Eintrag spalten"
    @cancel="close"
    @confirm="save"
  >
    <div
      v-if="originalEntry"
      class="space-y-4"
    >
      <!-- Original Entry Info -->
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

      <!-- Validation Messages -->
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
      <div class="segments-container max-h-[55vh] overflow-y-auto space-y-2 pr-1">
        <template
          v-for="(segment, idx) in segments"
          :key="segment.id"
        >
          <split-entry-segment-card
            v-model:segment="segments[idx]"
            :is-first="idx === 0"
            :is-last="idx === segments.length - 1"
            :can-remove="segments.length > 1"
            @insert-after="insertSegmentAfter(idx)"
            @remove="removeSegment(idx)"
            @snap-start="snapStart(idx)"
            @snap-end="snapEnd(idx)"
            @update-start="updateSegmentStart(idx)"
            @update-end="updateSegmentEnd(idx)"
            @update-duration="updateDuration(idx)"
            @add-pause="addPause(idx)"
          />

          <!-- Gap Element between segments -->
          <div
            v-if="idx < segments.length - 1 && getGap(idx) > 0"
            class="flex justify-center my-2"
          >
            <span class="px-2.5 py-0.5 rounded-full text-xs bg-surface-variant text-text-muted border border-border">
              Lücke: {{ formatDurationDisplay(getGap(idx), showSeconds) }}
            </span>
          </div>
        </template>
      </div>
    </div>

    <template #actions>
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
  </base-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { AlertCircle, AlertTriangle } from 'lucide-vue-next';
import BaseDialog from '../../../../core/components/BaseDialog.vue';
import SplitEntrySegmentCard from './SplitEntrySegmentCard.vue';
import TodoBadge from '../../components/TodoBadge.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import { useSettings } from '../../../setting/composables/useSettings';
import { formatDurationDisplay, parseUtcMs } from '../../composables/timeDurationHelpers';
import { useSplitEntry } from '../composables/useSplitEntry';
import moment from 'moment';

const emit = defineEmits(['updated']);
const { settings } = useSettings();
const showSeconds = computed(() => settings.value.show_seconds === 'true');

const {
  show,
  loading,
  originalEntry,
  segments,
  open,
  close,
  save,
  updateSegmentStart,
  updateSegmentEnd,
  updateDuration,
  snapStart,
  snapEnd,
  insertSegmentAfter,
  removeSegment,
  addPause,
  getGap,
  hasOverlapError,
  hasExternalOverlapError,
  hasOutOFRangeWarning,
  isValid,
} = useSplitEntry(() => emit('updated'));

const formatTime = (isoString?: string | null) => {
  if (!isoString) return 'Jetzt';
  return moment(`${isoString}Z`).format(showSeconds.value ? 'HH:mm:ss' : 'HH:mm');
};

const originalDurationSeconds = computed(() => {
  if (!originalEntry.value) return 0;
  const startMs = parseUtcMs(originalEntry.value.start_time);
  const endMs = originalEntry.value.end_time ? parseUtcMs(originalEntry.value.end_time) : Date.now();
  return Math.max(0, Math.floor((endMs - startMs) / 1000));
});

defineExpose({ open });
</script>
