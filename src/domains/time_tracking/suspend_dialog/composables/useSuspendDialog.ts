import { ref, computed, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import moment from 'moment';
import { getActiveTimelineEntry, updatePause, updateTimeEntry } from '../../api';
import type { Pause } from '../../api/types';
import {
  bookDowntimeAsPause,
  computeLiveEndTime,
  findOpenPause,
  formatActivityBreadcrumb,
  resolveAbsenceOptionPlan,
  resolveResumeAction,
  resumeOpenPause,
  toUtcIsoNoZ,
} from '../../away_dialog/composables/awayPausePolicy';
import { useLiveDialogNow } from '../../away_dialog/composables/useLiveDialogNow';

const TIMER_UPDATED_EVENT = 'timer-updated';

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
  await updatePause(pause.id, pause.start_time, toUtcIsoNoZ(new Date(pauseEndMs)), Boolean(pause.counts_as_work))();
  await runStopEntryAt(suspendStart);
  window.dispatchEvent(new Event(TIMER_UPDATED_EVENT));
  window.dispatchEvent(new Event('timer-stopped'));
  window.dispatchEvent(new Event('timeline-updated'));
};

const runStopAtSuspend = async (stopDate: Date) => {
  await runStopEntryAt(stopDate);
  window.dispatchEvent(new Event(TIMER_UPDATED_EVENT));
  window.dispatchEvent(new Event('timer-stopped'));
};

function useSuspendTiming(openPause: Ref<Pause | null>, nowMs: Ref<number>) {
  const suspendStartTime = ref<Date | null>(null);
  const initialEndTime = ref<Date | null>(null);
  const openedAtMs = ref(0);

  const suspendEndTime = computed(() =>
    computeLiveEndTime({
      initialEnd: initialEndTime.value,
      openedAtMs: openedAtMs.value,
      nowMs: nowMs.value,
      isPaused: openPause.value !== null,
    })
  );

  const durationSeconds = computed(() => {
    if (!suspendStartTime.value) return 0;
    return Math.max(0, Math.floor((suspendEndTime.value.getTime() - suspendStartTime.value.getTime()) / 1000));
  });

  const plan = computed(() =>
    resolveAbsenceOptionPlan({
      durationSeconds: durationSeconds.value,
      openPause: openPause.value,
      endDate: suspendEndTime.value,
    })
  );

  return { suspendStartTime, initialEndTime, openedAtMs, suspendEndTime, durationSeconds, plan };
}

export function useSuspendDialog() {
  const show = ref(false);
  const activeActivityName = ref('');
  const openPause = ref<Pause | null>(null);
  const loading = ref(false);
  const activeAction = ref<string | null>(null);
  let opening = false;

  const { nowMs, syncNow } = useLiveDialogNow(show);
  const timing = useSuspendTiming(openPause, nowMs);

  const closeDialog = () => {
    loading.value = false;
    activeAction.value = null;
    show.value = false;
  };

  const runAction = async (action: string, task: () => Promise<void>) => {
    loading.value = true;
    activeAction.value = action;
    await task();
    closeDialog();
  };

  const open = async (start: Date, end: Date) => {
    if (show.value || opening) return;
    opening = true;
    try {
      const activeRes = await getActiveTimelineEntry()();
      if (!E.isRight(activeRes) || !activeRes.right) return;
      activeActivityName.value = formatActivityBreadcrumb(activeRes.right);
      openPause.value = findOpenPause(activeRes.right);
      timing.suspendStartTime.value = start;
      timing.initialEndTime.value = end;
      timing.openedAtMs.value = Date.now();
      syncNow();
      show.value = true;
    } finally {
      opening = false;
    }
  };

  const bookAsPause = async (countsAsWork: boolean) => {
    const start = timing.suspendStartTime.value;
    if (!start) return;
    syncNow();
    await runAction(countsAsWork ? 'coffee' : 'pause', () =>
      bookDowntimeAsPause(start, timing.suspendEndTime.value, countsAsWork)
    );
  };

  const stopAtSuspend = async () => {
    const start = timing.suspendStartTime.value;
    if (!start) return;
    await runAction('stop', () => runStopAtSuspend(start));
  };

  const resumeFromPause = async (overrideCountsAsWork?: boolean) => {
    const pause = openPause.value;
    if (!pause) return;
    syncNow();
    await runAction(resolveResumeAction(overrideCountsAsWork), () =>
      resumeOpenPause(pause, timing.suspendEndTime.value, overrideCountsAsWork)
    );
  };

  const stopWhilePaused = async () => {
    const pause = openPause.value;
    const start = timing.suspendStartTime.value;
    if (!pause || !start) return;
    await runAction('stop-timer', () => runStopWhilePaused(pause, start));
  };

  return {
    show, activeActivityName, openPause, loading, activeAction,
    suspendStartTime: timing.suspendStartTime, suspendEndTime: timing.suspendEndTime,
    durationSeconds: timing.durationSeconds, plan: timing.plan,
    open, ignore: closeDialog, stayPaused: closeDialog,
    bookAsPause, stopAtSuspend, resumeFromPause, stopWhilePaused,
  };
}
