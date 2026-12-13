<template>
  <AppDialog
    :open="show"
    title="Ruhezustand erkannt"
    max-width="lg"
    @update:open="show = $event"
  >
    <template #header-prefix>
      <Moon class="w-3.5 h-3.5 text-warning shrink-0" />
    </template>

    <div class="space-y-4">
      <div class="flex items-start gap-3.5">
        <div class="w-10 h-10 rounded-xl bg-warning/10 text-warning border border-warning/20 flex items-center justify-center shrink-0">
          <Moon class="w-5 h-5" />
        </div>
        <div class="min-w-0 space-y-1">
          <h3 class="text-base font-semibold text-text-main tabular-nums">
            {{ formattedDuration }} Ausfallzeit
          </h3>
          <p class="text-xs text-text-muted leading-relaxed">
            Der PC war ausgeschaltet oder im Ruhezustand, während <span class="font-medium text-text-main">{{ activeActivityName }}</span> lief.
          </p>
        </div>
      </div>

      <div class="px-3.5 py-2.5 rounded-xl border border-border/80 bg-surface-variant/30 flex items-center justify-between text-xs">
        <span class="text-text-muted">Zeitraum</span>
        <span class="font-mono font-semibold text-text-main tabular-nums">
          {{ formattedStartTime }} – {{ formattedEndTime }} Uhr
        </span>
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
          Ignorieren
        </AppButton>
        <AppButton
          variant="secondary"
          size="sm"
          :loading="loading && action === 'stop'"
          @click="stopAtSuspend"
        >
          Nicht als Arbeitszeit
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :loading="loading && action === 'pause'"
          @click="bookAsPause"
        >
          Als Pause buchen
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { Moon } from 'lucide-vue-next';
import AppDialog from '../../../../shared/ui/AppDialog.vue';
import AppButton from '../../../../shared/ui/AppButton.vue';
import { useSettings } from '../../../setting/composables/useSettings';
import { formatDurationDisplay } from '../../composables/timeDurationHelpers';
import {
  getActiveTimelineEntry,
  startPause,
  updatePause,
  updateTimeEntry,
} from '../../api';
import * as E from 'fp-ts/Either';
import moment from 'moment';

const { settings } = useSettings();
const showSeconds = computed(() => settings.value.show_seconds === 'true');
const show = ref(false);
const activeActivityName = ref('');
const loading = ref(false);
const action = ref<'stop' | 'pause' | null>(null);

let suspendStartTime: Date | null = null;
let suspendEndTime: Date | null = null;

const formattedStartTime = computed(() => {
  if (!suspendStartTime) return '';
  return moment(suspendStartTime).format(showSeconds.value ? 'HH:mm:ss' : 'HH:mm');
});
const formattedEndTime = computed(() => {
  if (!suspendEndTime) return '';
  return moment(suspendEndTime).format(showSeconds.value ? 'HH:mm:ss' : 'HH:mm');
});
const durationSeconds = computed(() => {
  if (!suspendStartTime || !suspendEndTime) return 0;
  return Math.max(0, Math.floor((suspendEndTime.getTime() - suspendStartTime.getTime()) / 1000));
});
const formattedDuration = computed(() =>
  formatDurationDisplay(durationSeconds.value, showSeconds.value)
);

const open = async (start: Date, end: Date) => {
  const activeRes = await getActiveTimelineEntry()();
  if (E.isRight(activeRes) && activeRes.right) {
    const entry = activeRes.right;
    activeActivityName.value = entry.project_name
      ? `${entry.project_name} > ${entry.activity_name}`
      : entry.activity_name;
    suspendStartTime = start;
    suspendEndTime = end;
    show.value = true;
  }
};

const ignore = () => {
  show.value = false;
};

const bookAsPause = async () => {
  if (!suspendStartTime || !suspendEndTime) return;
  loading.value = true;
  action.value = 'pause';

  const activeRes = await getActiveTimelineEntry()();
  if (E.isRight(activeRes) && activeRes.right) {
    const entryId = activeRes.right.id;

    const pauseRes = await startPause(entryId)();
    if (E.isRight(pauseRes)) {
      const pause = pauseRes.right;
      const startIso = moment(suspendStartTime).utc().format('YYYY-MM-DDTHH:mm:ss');
      const endIso = moment(suspendEndTime).utc().format('YYYY-MM-DDTHH:mm:ss');

      await updatePause(pause.id, startIso, endIso)();
    }
    window.dispatchEvent(new Event('timer-updated'));
  }

  loading.value = false;
  show.value = false;
};

const stopAtSuspend = async () => {
  if (!suspendStartTime) return;
  loading.value = true;
  action.value = 'stop';

  const activeRes = await getActiveTimelineEntry()();
  if (E.isRight(activeRes) && activeRes.right) {
    const active = activeRes.right;
    const startIso = moment(suspendStartTime).utc().format('YYYY-MM-DDTHH:mm:ss');

    await updateTimeEntry({
      id: active.id,
      activityId: active.activity_id,
      startTime: active.start_time,
      endTime: startIso,
      note: active.note,
      todoId: active.todo_id,
    })();

    window.dispatchEvent(new Event('timer-updated'));
    window.dispatchEvent(new Event('timer-stopped'));
  }

  loading.value = false;
  show.value = false;
};

defineExpose({
  open,
});
</script>
