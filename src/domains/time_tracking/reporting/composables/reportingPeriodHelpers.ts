import {
  addDays,
  addMonths,
  addWeeks,
  differenceInCalendarDays,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  getISOWeek,
  isSameDay,
  isSameYear,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { de } from 'date-fns/locale'

export type ReportingPeriodUnit = 'day' | 'week' | 'month' | 'custom'

const WEEK_OPTIONS = { weekStartsOn: 1 } as const

const PRESET_UNIT_MAP: Record<string, ReportingPeriodUnit> = {
  today: 'day',
  yesterday: 'day',
  this_week: 'week',
  last_week: 'week',
  this_month: 'month',
  last_month: 'month',
}

export const resolveUnitFromPreset = (preset: string): ReportingPeriodUnit =>
  PRESET_UNIT_MAP[preset] ?? 'custom'

export const resolveRangeForUnit = (
  unit: 'day' | 'week' | 'month',
  anchorDate: Date
): [Date, Date] => {
  if (unit === 'day') return [startOfDay(anchorDate), endOfDay(anchorDate)]
  if (unit === 'week') {
    return [startOfWeek(anchorDate, WEEK_OPTIONS), endOfWeek(anchorDate, WEEK_OPTIONS)]
  }
  return [startOfMonth(anchorDate), endOfMonth(anchorDate)]
}

export const resolveSwitchUnitRange = (
  targetUnit: 'day' | 'week' | 'month',
  currentStart: Date,
  currentEnd: Date,
  now = new Date()
): [Date, Date] => {
  const anchor = now >= currentStart && now <= currentEnd ? now : currentStart
  return resolveRangeForUnit(targetUnit, anchor)
}

export const shiftReportingPeriod = (
  unit: ReportingPeriodUnit,
  currentStart: Date,
  currentEnd: Date,
  direction: -1 | 1
): [Date, Date] => {
  if (unit === 'day') return resolveRangeForUnit('day', addDays(currentStart, direction))
  if (unit === 'week') return resolveRangeForUnit('week', addWeeks(currentStart, direction))
  if (unit === 'month') return resolveRangeForUnit('month', addMonths(currentStart, direction))
  const spanDays = Math.max(1, differenceInCalendarDays(currentEnd, currentStart) + 1)
  const nextStart = addDays(currentStart, direction * spanDays)
  return [startOfDay(nextStart), endOfDay(addDays(nextStart, spanDays - 1))]
}

const formatRangeSpan = (start: Date, end: Date): string => {
  if (isSameDay(start, end)) return format(start, 'dd.MM.yyyy', { locale: de })
  const startPattern = isSameYear(start, end) ? 'dd.MM.' : 'dd.MM.yyyy'
  return `${format(start, startPattern, { locale: de })} – ${format(end, 'dd.MM.yyyy', { locale: de })}`
}

export const formatReportingPeriodLabel = (
  unit: ReportingPeriodUnit,
  start: Date,
  end: Date
): string => {
  if (unit === 'day') return format(start, 'EEE, dd.MM.yyyy', { locale: de })
  if (unit === 'week') return `KW ${getISOWeek(start)} · ${formatRangeSpan(start, end)}`
  if (unit === 'month') return format(start, 'MMMM yyyy', { locale: de })
  return formatRangeSpan(start, end)
}

export const isCurrentReportingPeriod = (
  unit: ReportingPeriodUnit,
  start: Date,
  end: Date,
  now = new Date()
): boolean => {
  if (unit === 'custom') return now >= startOfDay(start) && now <= endOfDay(end)
  const [curStart, curEnd] = resolveRangeForUnit(unit, now)
  return isSameDay(start, curStart) && isSameDay(end, curEnd)
}
