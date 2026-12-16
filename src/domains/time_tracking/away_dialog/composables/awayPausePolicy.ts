import moment from 'moment';
import * as E from 'fp-ts/Either';
import { createPause, getActiveTimelineEntry, updatePause } from '../../api';
import type { Pause, TimelineEntryDto } from '../../api/types';

const COFFEE_BREAK_MAX_SECONDS = 15 * 60;

export type AbsenceDialogMode = 'running' | 'paused';

export interface AbsenceOptionPlan {
  mode: AbsenceDialogMode;
  effectiveDurationSeconds: number;
  isShortBreak: boolean;
  canBookPaidBreak: boolean;
  isCoffeeBreakRecommended: boolean;
  canDowngradePaidPause: boolean;
  openPauseCountsAsWork: boolean;
}

export const toUtcIsoNoZ = (date: Date): string =>
  moment(date).utc().format('YYYY-MM-DDTHH:mm:ss');

export const findOpenPause = (entry: TimelineEntryDto): Pause | null =>
  entry.pauses?.find((pause) => pause.end_time === null) ?? null;

export const formatActivityBreadcrumb = (entry: TimelineEntryDto): string =>
  entry.project_name
    ? `${entry.project_name} > ${entry.activity_name}`
    : entry.activity_name;

const computeOpenPauseDuration = (openPause: Pause, endDate: Date): number => {
  const startMs = moment.utc(openPause.start_time).valueOf();
  return Math.max(0, Math.floor((endDate.getTime() - startMs) / 1000));
};

export const resolveAbsenceOptionPlan = (params: {
  durationSeconds: number;
  openPause: Pause | null;
  endDate: Date;
}): AbsenceOptionPlan => {
  const { durationSeconds, openPause, endDate } = params;

  if (!openPause) {
    const isShortBreak = durationSeconds < COFFEE_BREAK_MAX_SECONDS;
    return {
      mode: 'running',
      effectiveDurationSeconds: durationSeconds,
      isShortBreak,
      canBookPaidBreak: true,
      isCoffeeBreakRecommended: isShortBreak,
      canDowngradePaidPause: false,
      openPauseCountsAsWork: false,
    };
  }

  const effectiveDurationSeconds = computeOpenPauseDuration(openPause, endDate);
  const isShortBreak = effectiveDurationSeconds < COFFEE_BREAK_MAX_SECONDS;
  const openPauseCountsAsWork = Boolean(openPause.counts_as_work);

  return {
    mode: 'paused',
    effectiveDurationSeconds,
    isShortBreak,
    canBookPaidBreak: !openPauseCountsAsWork,
    isCoffeeBreakRecommended: isShortBreak,
    canDowngradePaidPause: !isShortBreak && openPauseCountsAsWork,
    openPauseCountsAsWork,
  };
};

export const computeLiveEndTime = (params: {
  initialEnd: Date | null;
  openedAtMs: number;
  nowMs: number;
  isPaused: boolean;
}): Date => {
  const { initialEnd, openedAtMs, nowMs, isPaused } = params;
  if (!initialEnd) return new Date(nowMs);
  if (isPaused) return new Date(Math.max(initialEnd.getTime(), nowMs));
  const extraMs = Math.max(0, nowMs - openedAtMs);
  return new Date(initialEnd.getTime() + extraMs);
};

export const formatAbsenceTimeRange = (params: {
  mode: AbsenceDialogMode;
  openPause: Pause | null;
  startTime: Date | null;
  endTime: Date;
  showSeconds: boolean;
  withSuffix?: boolean;
}): string => {
  const { mode, openPause, startTime, endTime, showSeconds, withSuffix } = params;
  const start =
    mode === 'paused' && openPause
      ? moment.utc(openPause.start_time).local()
      : moment(startTime ?? endTime);
  const end = moment(endTime);
  const fmt = showSeconds ? 'HH:mm:ss' : 'HH:mm';
  const suffix = withSuffix ? ' Uhr' : '';
  return `${start.format(fmt)} – ${end.format(fmt)}${suffix}`;
};

export const resolveResumeAction = (overrideCountsAsWork?: boolean): string => {
  if (overrideCountsAsWork === true) return 'resume-coffee';
  if (overrideCountsAsWork === false) return 'resume-unpaid';
  return 'resume';
};

export const bookDowntimeAsPause = async (
  start: Date,
  end: Date,
  countsAsWork: boolean
): Promise<void> => {
  const activeRes = await getActiveTimelineEntry()();
  if (!E.isRight(activeRes) || !activeRes.right) return;
  const safeEnd = new Date(Math.max(start.getTime() + 1000, end.getTime()));
  await createPause({
    timeEntryId: activeRes.right.id,
    startTime: toUtcIsoNoZ(start),
    endTime: toUtcIsoNoZ(safeEnd),
    countsAsWork,
  })();
  window.dispatchEvent(new Event('timer-updated'));
};

export const resumeOpenPause = async (
  pause: Pause,
  endTime: Date,
  overrideCountsAsWork?: boolean
): Promise<void> => {
  const safeEnd = new Date(
    Math.max(moment.utc(pause.start_time).valueOf() + 1000, endTime.getTime())
  );
  await updatePause(
    pause.id,
    pause.start_time,
    toUtcIsoNoZ(safeEnd),
    overrideCountsAsWork ?? Boolean(pause.counts_as_work)
  )();
  window.dispatchEvent(new Event('timer-updated'));
};
