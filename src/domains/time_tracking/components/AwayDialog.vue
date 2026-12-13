<template>
  <AppDialog
    :open="show"
    title="Abwesenheit erkannt"
    max-width="lg"
    @update:open="show = $event"
  >
    <template #header-prefix>
      <Clock class="w-3.5 h-3.5 text-warning shrink-0" />
    </template>

    <div class="space-y-5">
      <div class="flex items-start gap-3.5">
        <div class="w-10 h-10 rounded-xl bg-warning/10 text-warning border border-warning/20 flex items-center justify-center shrink-0">
          <Coffee class="w-5 h-5" />
        </div>
        <div class="min-w-0 space-y-1">
          <h3 class="text-base font-semibold text-text-main tabular-nums">
            {{ formattedAwayDuration }} inaktiv
          </h3>
          <p class="text-xs text-text-muted leading-relaxed">
            Währenddessen lief <span class="font-medium text-text-main">{{ activeActivityName }}</span>.
            Soll diese Zeit als Pause gebucht, weitergezählt oder umgebucht werden?
          </p>
        </div>
      </div>

      <div class="pt-4 border-t border-border/60">
        <activity-autocomplete
          v-model="selectedOtherActivity"
          label="Optional auf andere Tätigkeit buchen"
          clearable
        />
      </div>
    </div>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 w-full">
        <AppButton
          variant="ghost"
          size="sm"
          :disabled="loading"
          @click="ignore"
        >
          Weiter als Arbeitszeit
        </AppButton>
        <AppButton
          variant="secondary"
          size="sm"
          :loading="loading && !bookingOtherActivity"
          @click="bookAsPause"
        >
          Als Pause buchen
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :loading="loading && bookingOtherActivity"
          :disabled="!selectedOtherActivity"
          @click="bookToOtherActivity"
        >
          Auf Tätigkeit buchen
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { Clock, Coffee } from 'lucide-vue-next';
import AppDialog from '../../../shared/ui/AppDialog.vue';
import AppButton from '../../../shared/ui/AppButton.vue';
import { useSettings } from '../../setting/composables/useSettings';
import { formatDurationDisplay } from '../composables/timeDurationHelpers';
import {
  getActiveTimelineEntry,
  startPause,
  createManualTimeEntry,
  updatePause,
  updateTimeEntry,
  startTimeEntry,
} from '../api';
import ActivityAutocomplete from '../../activity/autocomplete/components/ActivityAutocomplete.vue';
import * as E from 'fp-ts/Either';
import moment from 'moment';

const { settings } = useSettings();
const show = ref(false);
const awaySeconds = ref(0);
const activeActivityName = ref('');
const loading = ref(false);
const bookingOtherActivity = ref(false);
let awayStartTime: Date | null = null;

const selectedOtherActivity = ref<string | null>(null);
const formattedAwayDuration = computed(() =>
  formatDurationDisplay(awaySeconds.value, settings.value.show_seconds === 'true')
);

const open = async (minutes: number, idleStart: Date) => {
  const activeRes = await getActiveTimelineEntry()();
  if (E.isRight(activeRes) && activeRes.right) {
    const entry = activeRes.right;
    activeActivityName.value = entry.project_name
      ? `${entry.project_name} > ${entry.activity_name}`
      : entry.activity_name;
    const elapsedSecs = Math.max(0, Math.floor((Date.now() - idleStart.getTime()) / 1000));
    awaySeconds.value = elapsedSecs > 0 ? elapsedSecs : Math.round(minutes * 60);
    awayStartTime = idleStart;
    selectedOtherActivity.value = null;
    show.value = true;
  }
};

const ignore = () => {
  show.value = false;
};

const UTC_ISO_FORMAT = 'YYYY-MM-DDTHH:mm:ss';
const toUtcIso = (date?: Date) => moment(date).utc().format(UTC_ISO_FORMAT);

const createPauseForActiveTimer = async (entryId: string) => {
  if (!awayStartTime) return;
  const pauseRes = await startPause(entryId)();
  if (E.isRight(pauseRes)) {
    const pause = pauseRes.right;
    const startIso = toUtcIso(awayStartTime);
    const endIso = toUtcIso();

    await updatePause(pause.id, startIso, endIso)();
  }
};

const bookAsPause = async () => {
  if (!awayStartTime) return;
  loading.value = true;
  bookingOtherActivity.value = false;

  const activeRes = await getActiveTimelineEntry()();
  if (E.isRight(activeRes) && activeRes.right) {
    await createPauseForActiveTimer(activeRes.right.id);
    window.dispatchEvent(new Event('timer-updated'));
  }

  loading.value = false;
  show.value = false;
};

const bookToOtherActivity = async () => {
  if (!awayStartTime || !selectedOtherActivity.value) return;
  loading.value = true;
  bookingOtherActivity.value = true;

  const activeRes = await getActiveTimelineEntry()();
  if (E.isRight(activeRes) && activeRes.right) {
    const active = activeRes.right;
    const startIso = toUtcIso(awayStartTime);
    const endIso = toUtcIso();

    // 1. Stop active activity at awayStartTime
    await updateTimeEntry({
      id: active.id,
      activityId: active.activity_id,
      startTime: active.start_time,
      endTime: startIso,
      note: active.note,
      todoId: active.todo_id,
    })();

    // 2. Create manual entry for other activity
    await createManualTimeEntry({
      activityId: selectedOtherActivity.value,
      startTime: startIso,
      endTime: endIso,
    })();

    // 3. Start previous activity again
    await startTimeEntry(active.activity_id, active.todo_id)();

    window.dispatchEvent(new Event('timer-updated'));
    window.dispatchEvent(new Event('timer-started'));
  }

  loading.value = false;
  show.value = false;
};

defineExpose({
  open,
});
</script>
