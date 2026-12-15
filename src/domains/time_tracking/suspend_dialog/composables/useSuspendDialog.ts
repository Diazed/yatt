import { ref, computed } from 'vue';
import * as E from 'fp-ts/Either';
import moment from 'moment';
import {
  getActiveTimelineEntry,
  startPause,
  updatePause,
  updateTimeEntry,
} from '../../api';
import type { Pause } from '../../api/types';
import {
  findOpenPause,
  formatActivityBreadcrumb,
  resolveAbsenceOptionPlan,
  toUtcIsoNoZ,
} from '../../away_dialog/composables/awayPausePolicy';

const TIMER_UPDATED_EVENT = 'timer-updated';

const runBookAsPause = async (start: Date, end: Date, countsAsWork: boolean) => {
  const activeRes = await getActiveTimelineEntry()();
  if (!E.isRight(activeRes) || !activeRes.right) return;
  const pauseRes = await startPause(activeRes.right.id, countsAsWork)();
  if (E.isRight(pauseRes)) {
    await updatePause(pauseRes.right.id, toUtcIsoNoZ(start), toUtcIsoNoZ(end), countsAsWork)();
  }
  window.dispatchEvent(new Event(TIMER_UPDATED_EVENT));
};

const runStopEntryAt = async (stopDate: Date) => {
  const activeRes = await getActiveTimelineEntry()();
  if (!E.isRight(activeRes) || !activeRes.right) return;
  const active = activeRes.right;
  await updateTimeEntry({
    id: active.id,
    activityId: active.activity_id,
    startTime: active.start_time,
    endTime: toUtcIsoNoZ(stopDate),
    note: active.note,
    todoId: active.todo_id,
  })();
};

const runStopWhilePaused = async (pause: Pause, suspendStart: Date) => {
  const pauseEndMs = Math.max(moment.utc(pause.start_time).valueOf() + 1000, suspendStart.getTime());
  await updatePause(
    pause.id,
    pause.start_time,
    toUtcIsoNoZ(new Date(pauseEndMs)),
    Boolean(pause.counts_as_work)
  )();
  await runStopEntryAt(suspendStart);
  window.dispatchEvent(new Event(TIMER_UPDATED_EVENT));
  window.dispatchEvent(new Event('timer-stopped'));
  window.dispatchEvent(new Event('timeline-updated'));
};

const resolveResumeAction = (overrideCountsAsWork?: boolean): string => {
  if (overrideCountsAsWork === true) return 'resume-coffee';
  if (overrideCountsAsWork === false) return 'resume-unpaid';
  return 'resume';
};

export function useSuspendDialog() {
  const show = ref(false);
  const activeActivityName = ref('');
  const openPause = ref<Pause | null>(null);
  const loading = ref(false);
  const activeAction = ref<string | null>(null);
  const suspendStartTime = ref<Date | null>(null);
  const suspendEndTime = ref<Date | null>(null);

  const durationSeconds = computed(() => {
    if (!suspendStartTime.value || !suspendEndTime.value) return 0;
    return Math.max(0, Math.floor((suspendEndTime.value.getTime() - suspendStartTime.value.getTime()) / 1000));
  });

  const plan = computed(() =>
    resolveAbsenceOptionPlan({
      durationSeconds: durationSeconds.value,
      openPause: openPause.value,
      endDate: suspendEndTime.value ?? new Date(),
    })
  );

  const closeDialog = () => {
    loading.value = false;
    activeAction.value = null;
    show.value = false;
  };

  const open = async (start: Date, end: Date) => {
    const activeRes = await getActiveTimelineEntry()();
    if (!E.isRight(activeRes) || !activeRes.right) return;
    const entry = activeRes.right;
    activeActivityName.value = formatActivityBreadcrumb(entry);
    openPause.value = findOpenPause(entry);
    suspendStartTime.value = start;
    suspendEndTime.value = end;
    show.value = true;
  };

  const bookAsPause = async (countsAsWork: boolean) => {
    if (!suspendStartTime.value || !suspendEndTime.value) return;
    loading.value = true;
    activeAction.value = countsAsWork ? 'coffee' : 'pause';
    await runBookAsPause(suspendStartTime.value, suspendEndTime.value, countsAsWork);
    closeDialog();
  };

  const stopAtSuspend = async () => {
    if (!suspendStartTime.value) return;
    loading.value = true;
    activeAction.value = 'stop';
    await runStopEntryAt(suspendStartTime.value);
    window.dispatchEvent(new Event(TIMER_UPDATED_EVENT));
    window.dispatchEvent(new Event('timer-stopped'));
    closeDialog();
  };

  const resumeFromPause = async (overrideCountsAsWork?: boolean) => {
    const pause = openPause.value;
    if (!pause) return;
    loading.value = true;
    activeAction.value = resolveResumeAction(overrideCountsAsWork);
    const endIso = toUtcIsoNoZ(suspendEndTime.value ?? new Date());
    await updatePause(pause.id, pause.start_time, endIso, overrideCountsAsWork ?? Boolean(pause.counts_as_work))();
    window.dispatchEvent(new Event(TIMER_UPDATED_EVENT));
    closeDialog();
  };

  const stopWhilePaused = async () => {
    const pause = openPause.value;
    if (!pause || !suspendStartTime.value) return;
    loading.value = true;
    activeAction.value = 'stop-timer';
    await runStopWhilePaused(pause, suspendStartTime.value);
    closeDialog();
  };

  return {
    show, activeActivityName, openPause, loading, activeAction,
    suspendStartTime, suspendEndTime, durationSeconds, plan,
    open, ignore: closeDialog, stayPaused: closeDialog,
    bookAsPause, stopAtSuspend, resumeFromPause, stopWhilePaused,
  };
}
