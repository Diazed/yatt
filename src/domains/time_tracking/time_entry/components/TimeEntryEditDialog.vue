<template>
  <base-dialog
    v-model="dialogOpen"
    max-width="550px"
    title="Zeiteintrag bearbeiten"
    confirm-text="Speichern"
    @cancel="dialogOpen = false"
    @confirm="save"
  >
    <div
      v-if="editedEntry"
      class="space-y-5"
      @keydown.ctrl.enter.prevent="save"
    >
      <activity-autocomplete
        v-model="editedEntry.activity_id"
        label="Tätigkeit"
        :clearable="false"
      />

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <yatt-time-input
          v-model="editedEntry.start_time"
          :granularity="showSeconds ? 'second' : 'minute'"
          label="Startzeit"
        />
        <yatt-time-input
          v-model="editedEntry.end_time"
          :base-date="editedEntry.start_time"
          :granularity="showSeconds ? 'second' : 'minute'"
          label="Endzeit"
        />
      </div>

      <!-- Pauses -->
      <TimeEntryPausesEditor
        v-model="editedEntry.pauses"
        :base-date="editedEntry.start_time"
        :show-seconds="showSeconds"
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

        <yatt-tag-select
          v-model="selectedTags"
          label="Tags"
        />
      </div>
    </div>
  </base-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import BaseDialog from '../../../../core/components/BaseDialog.vue';
import YattTimeInput from '../../../../core/components/YattTimeInput.vue';
import ActivityAutocomplete from '../../../activity/autocomplete/components/ActivityAutocomplete.vue';
import YattTagSelect from '../../../tag/select/components/YattTagSelect.vue';
import TimeEntryPausesEditor from './TimeEntryPausesEditor.vue';
import { useSettings } from '../../../setting/composables/useSettings';
import {
  updateTimeEntry,
  addTimeEntryTag,
  removeTimeEntryTag,
  updatePause,
  deletePause,
  type TimelineEntryDto,
} from '../../api';
import { cloneDeep } from 'lodash';

const props = defineProps<{
  modelValue: boolean;
  entry: TimelineEntryDto;
}>();

const emit = defineEmits(['update:modelValue', 'updated']);

const dialogOpen = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val),
});

const { settings } = useSettings();
const showSeconds = computed(() => settings.value.show_seconds === 'true');
const editedEntry = ref<TimelineEntryDto | null>(null);
const selectedTags = ref<string[]>([]);
const deletedPauseIds = ref<string[]>([]);

const removePause = (index: number) => {
  if (!editedEntry.value) return;
  const p = editedEntry.value.pauses[index];
  deletedPauseIds.value.push(p.id);
  editedEntry.value.pauses.splice(index, 1);
};

watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen && props.entry) {
      const cloned = cloneDeep(props.entry);
      cloned.pauses = cloned.pauses.map((p) => ({ ...p, counts_as_work: Boolean(p.counts_as_work) }));
      editedEntry.value = cloned;
      selectedTags.value = props.entry.tags.map((t) => t.id);
      deletedPauseIds.value = [];
    }
  }
);

const save = async () => {
  if (!editedEntry.value || !editedEntry.value.activity_id) return;
  const entry = editedEntry.value;

  const note = entry.note?.trim() === '' ? null : entry.note;

  await updateTimeEntry({
    id: entry.id,
    activityId: entry.activity_id,
    startTime: entry.start_time,
    endTime: entry.end_time || null,
    note,
    todoId: entry.todo_id,
  })();

  for (const id of deletedPauseIds.value) {
    await deletePause(id)();
  }
  for (const p of entry.pauses) {
    await updatePause(p.id, p.start_time, p.end_time || null, Boolean(p.counts_as_work))();
  }

  const oldTagIds = props.entry.tags.map((t) => t.id);
  const newTagIds = selectedTags.value;

  const toAdd = newTagIds.filter((id) => !oldTagIds.includes(id));
  const toRemove = oldTagIds.filter((id) => !newTagIds.includes(id));

  for (const tagId of toAdd) {
    await addTimeEntryTag(entry.id, tagId)();
  }
  for (const tagId of toRemove) {
    await removeTimeEntryTag(entry.id, tagId)();
  }

  dialogOpen.value = false;
  window.dispatchEvent(new Event('timer-updated'));
  emit('updated');
};
</script>
