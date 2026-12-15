import { ref, computed } from 'vue';
import * as E from 'fp-ts/Either';
import {
  getActiveTimelineEntry,
  startPause,
  createManualTimeEntry,
  updatePause,
  updateTimeEntry,
  startTimeEntry,
} from '../../api';
import type { Pause } from '../../api/types';
import {
  findOpenPause,
  formatActivityBreadcrumb,
  resolveAbsenceOptionPlan,
  toUtcIsoNoZ,
} from './awayPausePolicy';

const runBookAsPause = async (start: Date, end: Date, countsAsWork: boolean) => {
  const activeRes = await getActiveTimelineEntry()();
  if (!E.isRight(activeRes) || !activeRes.right) return;
  const pauseRes = await startPause(activeRes.right.id, countsAsWork)();
  if (E.isRight(pauseRes)) {
    await updatePause(
      pauseRes.right.id,
      toUtcIsoNoZ(start),
      toUtcIsoNoZ(end),
      countsAsWork
    )();
  }
  window.dispatchEvent(new Event('timer-updated'));
};

const runBookToOtherActivity = async (start: Date, end: Date, activityId: string) => {
  const activeRes = await getActiveTimelineEntry()();
  if (!E.isRight(activeRes) || !activeRes.right) return;
  const active = activeRes.right;
  const startIso = toUtcIsoNoZ(start);
  const endIso = toUtcIsoNoZ(end);

  await updateTimeEntry({
    id: active.id,
    activityId: active.activity_id,
    startTime: active.start_time,
    endTime: startIso,
    note: active.note,
    todoId: active.todo_id,
  })();
  await createManualTimeEntry({ activityId, startTime: startIso, endTime: endIso })();
  await startTimeEntry(active.activity_id, active.todo_id)();
  window.dispatchEvent(new Event('timer-updated'));
  window.dispatchEvent(new Event('timer-started'));
};

export function useAwayDialog() {
  const show = ref(false);
  const awaySeconds = ref(0);
  const activeActivityName = ref('');
  const openPause = ref<Pause | null>(null);
  const loading = ref(false);
  const activeAction = ref<string | null>(null);
  const selectedOtherActivity = ref<string | null>(null);
  const awayStartTime = ref<Date | null>(null);
  const awayEndTime = ref<Date | null>(null);

  const plan = computed(() =>
    resolveAbsenceOptionPlan({
      durationSeconds: awaySeconds.value,
      openPause: openPause.value,
      endDate: awayEndTime.value ?? new Date(),
    })
  );

  const closeDialog = () => {
    loading.value = false;
    activeAction.value = null;
    show.value = false;
  };

  const open = async (minutes: number, idleStart: Date, idleEnd?: Date) => {
    const activeRes = await getActiveTimelineEntry()();
    if (!E.isRight(activeRes) || !activeRes.right) return;
    const entry = activeRes.right;
    const resolvedEnd = idleEnd ?? new Date();
    const elapsedSecs = Math.max(0, Math.floor((resolvedEnd.getTime() - idleStart.getTime()) / 1000));
    activeActivityName.value = formatActivityBreadcrumb(entry);
    openPause.value = findOpenPause(entry);
    awaySeconds.value = elapsedSecs > 0 ? elapsedSecs : Math.round(minutes * 60);
    awayStartTime.value = idleStart;
    awayEndTime.value = resolvedEnd;
    selectedOtherActivity.value = null;
    show.value = true;
  };

  const bookAsPause = async (countsAsWork: boolean) => {
    if (!awayStartTime.value) return;
    loading.value = true;
    activeAction.value = countsAsWork ? 'coffee' : 'pause';
    await runBookAsPause(awayStartTime.value, awayEndTime.value ?? new Date(), countsAsWork);
    closeDialog();
  };

  const bookToOtherActivity = async () => {
    if (!awayStartTime.value || !selectedOtherActivity.value) return;
    loading.value = true;
    activeAction.value = 'other';
    await runBookToOtherActivity(awayStartTime.value, awayEndTime.value ?? new Date(), selectedOtherActivity.value);
    closeDialog();
  };

  const resumeFromPause = async (overrideCountsAsWork?: boolean) => {
    const pause = openPause.value;
    if (!pause) return;
    loading.value = true;
    let action = 'resume';
    if (overrideCountsAsWork === true) action = 'resume-coffee';
    else if (overrideCountsAsWork === false) action = 'resume-unpaid';
    activeAction.value = action;
    const endIso = toUtcIsoNoZ(awayEndTime.value ?? new Date());
    await updatePause(pause.id, pause.start_time, endIso, overrideCountsAsWork ?? Boolean(pause.counts_as_work))();
    window.dispatchEvent(new Event('timer-updated'));
    closeDialog();
  };

  return {
    show, awaySeconds, activeActivityName, openPause, loading, activeAction,
    selectedOtherActivity, awayStartTime, awayEndTime, plan,
    open, ignore: closeDialog, stayPaused: closeDialog, bookAsPause, bookToOtherActivity, resumeFromPause,
  };
}
