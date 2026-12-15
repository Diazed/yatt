import moment from 'moment';
import type { Pause, TimelineEntryDto } from '../../api/types';

const COFFEE_BREAK_MAX_SECONDS = 15 * 60;

export type AbsenceDialogMode = 'running' | 'paused';

export interface AbsenceOptionPlan {
  mode: AbsenceDialogMode;
  effectiveDurationSeconds: number;
  isShortBreak: boolean;
  canBookCoffeeBreak: boolean;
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
      canBookCoffeeBreak: isShortBreak,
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
    canBookCoffeeBreak: isShortBreak && !openPauseCountsAsWork,
    canDowngradePaidPause: !isShortBreak && openPauseCountsAsWork,
    openPauseCountsAsWork,
  };
};
