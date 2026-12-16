import { ref, computed, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import {
  getActiveTimelineEntry,
  createManualTimeEntry,
  updateTimeEntry,
  startTimeEntry,
} from '../../api';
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
} from './awayPausePolicy';
import { useLiveDialogNow } from './useLiveDialogNow';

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

function useAwayTiming(openPause: Ref<Pause | null>, nowMs: Ref<number>) {
  const awayStartTime = ref<Date | null>(null);
  const initialEndTime = ref<Date | null>(null);
  const openedAtMs = ref(0);
  const fallbackSeconds = ref(0);

  const awayEndTime = computed(() =>
    computeLiveEndTime({
      initialEnd: initialEndTime.value,
      openedAtMs: openedAtMs.value,
      nowMs: nowMs.value,
      isPaused: openPause.value !== null,
    })
  );

  const awaySeconds = computed(() => {
    if (!awayStartTime.value) return fallbackSeconds.value;
    if (fallbackSeconds.value > 0) {
      return fallbackSeconds.value + Math.max(0, Math.floor((nowMs.value - openedAtMs.value) / 1000));
    }
    return Math.max(0, Math.floor((awayEndTime.value.getTime() - awayStartTime.value.getTime()) / 1000));
  });

  const plan = computed(() =>
    resolveAbsenceOptionPlan({
      durationSeconds: awaySeconds.value,
      openPause: openPause.value,
      endDate: awayEndTime.value,
    })
  );

  return { awayStartTime, initialEndTime, openedAtMs, fallbackSeconds, awayEndTime, awaySeconds, plan };
}

export function useAwayDialog() {
  const show = ref(false);
  const activeActivityName = ref('');
  const openPause = ref<Pause | null>(null);
  const loading = ref(false);
  const activeAction = ref<string | null>(null);
  const selectedOtherActivity = ref<string | null>(null);
  let opening = false;

  const { nowMs, syncNow } = useLiveDialogNow(show);
  const timing = useAwayTiming(openPause, nowMs);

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

  const open = async (minutes: number, idleStart: Date, idleEnd?: Date) => {
    if (show.value || opening) return;
    opening = true;
    try {
      const activeRes = await getActiveTimelineEntry()();
      if (!E.isRight(activeRes) || !activeRes.right) return;
      const now = Date.now();
      const resolvedEnd = idleEnd ?? new Date(now);
      const elapsedSecs = Math.max(0, Math.floor((resolvedEnd.getTime() - idleStart.getTime()) / 1000));
      activeActivityName.value = formatActivityBreadcrumb(activeRes.right);
      openPause.value = findOpenPause(activeRes.right);
      timing.awayStartTime.value = idleStart;
      timing.initialEndTime.value = resolvedEnd;
      timing.openedAtMs.value = now;
      timing.fallbackSeconds.value = elapsedSecs > 0 ? 0 : Math.round(minutes * 60);
      selectedOtherActivity.value = null;
      syncNow();
      show.value = true;
    } finally {
      opening = false;
    }
  };

  const bookAsPause = async (countsAsWork: boolean) => {
    const start = timing.awayStartTime.value;
    if (!start) return;
    syncNow();
    await runAction(countsAsWork ? 'coffee' : 'pause', () =>
      bookDowntimeAsPause(start, timing.awayEndTime.value, countsAsWork)
    );
  };

  const bookToOtherActivity = async () => {
    const start = timing.awayStartTime.value;
    const activityId = selectedOtherActivity.value;
    if (!start || !activityId) return;
    syncNow();
    await runAction('other', () => runBookToOtherActivity(start, timing.awayEndTime.value, activityId));
  };

  const resumeFromPause = async (overrideCountsAsWork?: boolean) => {
    const pause = openPause.value;
    if (!pause) return;
    syncNow();
    await runAction(resolveResumeAction(overrideCountsAsWork), () =>
      resumeOpenPause(pause, timing.awayEndTime.value, overrideCountsAsWork)
    );
  };

  return {
    show, awaySeconds: timing.awaySeconds, activeActivityName, openPause, loading, activeAction,
    selectedOtherActivity, awayStartTime: timing.awayStartTime, awayEndTime: timing.awayEndTime, plan: timing.plan,
    open, ignore: closeDialog, stayPaused: closeDialog, bookAsPause, bookToOtherActivity, resumeFromPause,
  };
}
