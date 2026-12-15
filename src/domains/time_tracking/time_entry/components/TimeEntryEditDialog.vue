<template>
  <AppDialog
    :open="dialogOpen"
    max-width="2xl"
    title="Zeiteintrag bearbeiten"
    @update:open="dialogOpen = $event"
  >
    <template #header-prefix>
      <div class="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
        <Clock class="w-4 h-4" />
      </div>
    </template>

    <div
      v-if="editedEntry"
      class="space-y-4"
      @keydown.ctrl.enter.prevent="save"
    >
      <!-- Hero Summary Header -->
      <div class="rounded-xl border border-border bg-surface-hover/40 px-4 py-3 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-sm font-semibold text-text-main truncate">
            {{ editedEntry.activity_name }}
          </div>
          <div class="text-xs text-text-muted">
            {{ editedEntry.end_time ? 'Abgeschlossener Eintrag' : 'Laufender Timer' }}
          </div>
        </div>
        <div class="text-right shrink-0">
          <div class="text-sm font-bold text-primary">
            {{ formatDurationDisplay(netWorkedSeconds, showSeconds) }}
          </div>
          <div class="text-[11px] text-text-muted">
            Netto-Arbeitszeit
          </div>
        </div>
      </div>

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
        <div class="text-xs font-semibold text-text-muted uppercase tracking-wide">
          Kontext & Zeitachse
        </div>
        <TimeEntryContextStrip
          :start-time="editedEntry.start_time"
          :end-time="editedEntry.end_time"
          :previous-entry="previousEntry"
          :next-entry="nextEntry"
          @snap-previous="snapToPrevious"
          @snap-next="snapToNext"
        />
        <TimeRangeDragBar
          :start-time="editedEntry.start_time"
          :end-time="editedEntry.end_time"
          :color="editedEntry.activity_color"
          :pauses="editedEntry.pauses"
          :previous-entry="previousEntry"
          :next-entry="nextEntry"
          :has-overlap="Boolean(overlappingEntry || hasInvalidRange)"
          :is-running="editedEntry.end_time === null"
          @update:range="handleDragRange"
        />
      </div>

      <ActivityAutocomplete
        v-model="editedEntry.activity_id"
        label="Tätigkeit"
        :clearable="false"
      />

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <YattTimeInput
          v-model="editedEntry.start_time"
          :granularity="showSeconds ? 'second' : 'minute'"
          label="Startzeit"
        />
        <YattTimeInput
          v-model="editedEntry.end_time"
          :base-date="editedEntry.start_time"
          :granularity="showSeconds ? 'second' : 'minute'"
          label="Endzeit"
        />
      </div>

      <!-- Verknüpfungen -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/60">
        <TodoSelect
          v-model="editedEntry.todo_id"
          label="Verknüpftes To-Do"
        />
        <MeetingSelect
          :model-value="editedEntry.meeting_id ?? null"
          label="Verknüpftes Meeting"
          @update:model-value="editedEntry.meeting_id = $event"
        />
      </div>

      <!-- Pauses -->
      <TimeEntryPausesEditor
        v-model="editedEntry.pauses"
        :base-date="editedEntry.start_time"
        :show-seconds="showSeconds"
        @add="addPause"
        @remove="removePause"
      />

      <!-- Note & Tags -->
      <div class="pt-4 border-t border-border/60 space-y-4">
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-medium text-text-muted select-none">Notiz</label>
          <textarea
            v-model="editedEntry.note"
            rows="3"
            placeholder="Notizen zum Zeiteintrag..."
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
          Speichern
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, Clock } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import YattTimeInput from '../../../../core/components/YattTimeInput.vue'
import ActivityAutocomplete from '../../../activity/autocomplete/components/ActivityAutocomplete.vue'
import TodoSelect from '../../../todo/select/components/TodoSelect.vue'
import MeetingSelect from '../../../meeting/select/components/MeetingSelect.vue'
import YattTagSelect from '../../../tag/select/components/YattTagSelect.vue'
import TimeEntryPausesEditor from './TimeEntryPausesEditor.vue'
import TimeEntryContextStrip from './TimeEntryContextStrip.vue'
import TimeRangeDragBar from './TimeRangeDragBar.vue'
import { useSettings } from '../../../setting/composables/useSettings'
import {
  computeNetWorkedSeconds,
  formatDurationDisplay,
} from '../../composables/timeDurationHelpers'
import { getEntryDisplayTitle } from '../composables/timeEntryContextHelpers'
import { useTimeEntryEdit } from '../composables/useTimeEntryEdit'
import type { TimelineEntryDto } from '../../api'

const props = withDefaults(
  defineProps<{ entry: TimelineEntryDto; allEntries?: TimelineEntryDto[] }>(),
  { allEntries: () => [] }
)

const dialogOpen = defineModel<boolean>({ default: false })
const emit = defineEmits<{ updated: [] }>()
const { settings } = useSettings()
const showSeconds = computed(() => settings.value?.show_seconds === 'true')

const {
  editedEntry, selectedTags, previousEntry, nextEntry, hasInvalidRange,
  overlappingEntry, canSave, handleDragRange, snapToPrevious, snapToNext,
  addPause, removePause, save,
} = useTimeEntryEdit({
  entry: () => props.entry,
  allEntries: () => props.allEntries,
  dialogOpen,
  onUpdated: () => emit('updated'),
})

const netWorkedSeconds = computed(() =>
  editedEntry.value ? computeNetWorkedSeconds(editedEntry.value) : 0
)
</script>
