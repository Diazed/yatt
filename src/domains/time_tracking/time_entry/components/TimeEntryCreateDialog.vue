<template>
  <AppDialog
    :open="dialogOpen"
    max-width="2xl"
    title="Zeitblock einfügen"
    @update:open="dialogOpen = $event"
  >
    <template #header-prefix>
      <div class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <PlusCircle class="w-4 h-4" />
      </div>
    </template>

    <div
      class="space-y-4"
      @keydown.ctrl.enter.prevent="save"
    >
      <!-- Validation Banner -->
      <div
        v-if="hasInvalidRange || overlappingEntry"
        class="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger font-medium flex items-center gap-2"
      >
        <AlertCircle class="w-4 h-4 shrink-0" />
        <span v-if="hasInvalidRange">Endzeit muss nach der Startzeit liegen.</span>
        <span v-else-if="overlappingEntry">
          Überschneidung mit „{{ getEntryDisplayTitle(overlappingEntry) }}“.
        </span>
      </div>

      <!-- Inset Kontext & Zeitachse -->
      <div class="rounded-xl border border-border bg-surface-variant/20 p-3.5 space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="text-xs font-semibold text-text-muted uppercase tracking-wide">
            Kontext & Zeitachse
          </span>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button
              v-for="mins in [15, 30, 45, 60]"
              :key="mins"
              type="button"
              class="px-2 py-0.5 rounded-md text-[11px] font-medium border border-border bg-surface hover:bg-surface-hover text-text-main transition cursor-pointer"
              @click="applyDurationMinutes(mins)"
            >
              {{ mins === 60 ? '1h' : `${mins}m` }}
            </button>
            <button
              v-if="gapStart && gapEnd"
              type="button"
              class="px-2 py-0.5 rounded-md text-[11px] font-semibold border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition cursor-pointer"
              @click="fillWholeGap"
            >
              Ganze Lücke
            </button>
          </div>
        </div>

        <TimeEntryContextStrip
          :start-time="startTime"
          :end-time="endTime"
          :previous-entry="previousEntry"
          :next-entry="nextEntry"
          @snap-previous="snapToPrevious"
          @snap-next="snapToNext"
        />
        <TimeRangeDragBar
          :start-time="startTime"
          :end-time="endTime"
          :previous-entry="previousEntry"
          :next-entry="nextEntry"
          :has-overlap="Boolean(overlappingEntry || hasInvalidRange)"
          @update:range="handleDragRange"
        />
      </div>

      <ActivityAutocomplete
        v-model="activityId"
        label="Tätigkeit"
        :clearable="false"
      />

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-medium text-text-muted select-none">Datum</label>
          <input
            v-model="date"
            type="date"
            class="w-full h-9 px-2.5 text-sm text-text-main bg-surface-variant/30 border border-border/80 focus:border-primary rounded-lg outline-none transition"
          >
        </div>
        <YattTimeInput
          v-model="startTime"
          :granularity="showSeconds ? 'second' : 'minute'"
          label="Startzeit"
        />
        <YattTimeInput
          v-model="endTime"
          :base-date="startTime"
          :granularity="showSeconds ? 'second' : 'minute'"
          label="Endzeit"
        />
      </div>

      <!-- Verknüpfungen -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/60">
        <TodoSelect
          v-model="todoId"
          label="Verknüpftes To-Do"
        />
        <MeetingSelect
          v-model="meetingId"
          label="Verknüpftes Meeting"
        />
      </div>

      <!-- Note & Tags -->
      <div class="pt-4 border-t border-border/60 space-y-4">
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-medium text-text-muted select-none">Notiz</label>
          <textarea
            v-model="note"
            rows="2"
            placeholder="Notizen zum Zeitblock..."
            class="w-full text-sm text-text-main placeholder:text-text-muted/55 bg-surface-variant/30 hover:bg-surface-variant/45 focus:bg-surface-variant/50 border border-border/80 focus:border-primary rounded-lg p-2.5 outline-none transition resize-y"
          />
        </div>

        <YattTagSelect
          v-model="selectedTags"
          label="Tags"
        />
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-end gap-2">
        <AppButton
          size="sm"
          variant="ghost"
          @click="dialogOpen = false"
        >
          Abbrechen
        </AppButton>
        <AppButton
          size="sm"
          variant="primary"
          :disabled="!canSave"
          @click="save"
        >
          Zeitblock einfügen
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, PlusCircle } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import YattTimeInput from '../../../../core/components/YattTimeInput.vue'
import ActivityAutocomplete from '../../../activity/autocomplete/components/ActivityAutocomplete.vue'
import TodoSelect from '../../../todo/select/components/TodoSelect.vue'
import MeetingSelect from '../../../meeting/select/components/MeetingSelect.vue'
import YattTagSelect from '../../../tag/select/components/YattTagSelect.vue'
import TimeEntryContextStrip from './TimeEntryContextStrip.vue'
import TimeRangeDragBar from './TimeRangeDragBar.vue'
import { useSettings } from '../../../setting/composables/useSettings'
import { getEntryDisplayTitle } from '../composables/timeEntryContextHelpers'
import { useTimeEntryCreate } from '../composables/useTimeEntryCreate'

const emit = defineEmits<{ created: [] }>()

const { settings } = useSettings()
const showSeconds = computed(() => settings.value?.show_seconds === 'true')

const {
  dialogOpen,
  activityId,
  todoId,
  meetingId,
  selectedTags,
  note,
  date,
  startTime,
  endTime,
  gapStart,
  gapEnd,
  previousEntry,
  nextEntry,
  hasInvalidRange,
  overlappingEntry,
  canSave,
  open,
  applyDurationMinutes,
  fillWholeGap,
  snapToPrevious,
  snapToNext,
  handleDragRange,
  save,
} = useTimeEntryCreate(() => emit('created'))

defineExpose({ open })
</script>
