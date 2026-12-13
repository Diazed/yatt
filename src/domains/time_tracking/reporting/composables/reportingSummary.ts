import { format, getISODay, parseISO } from 'date-fns'
import type { DayAdjustment, TimelineEntryDto } from '../../api'
import {
  getBaseTargetHoursForWeekday,
  getEffectiveTargetHours,
} from '../../composables/dayAdjustmentHelpers'
import { formatReportDuration, type ReportRow } from './reportingHelpers'

export interface ReportSummary {
  totalDurationSeconds: number
  targetDurationSeconds: number
  overtimeSeconds: number
}

const calculateTargetDurationSeconds = (
  entries: TimelineEntryDto[],
  adjustments: DayAdjustment[],
  settings: Record<string, string>
): number => {
  const adjustmentsByDate = new Map<string, DayAdjustment>()
  for (const adj of adjustments) {
    adjustmentsByDate.set(adj.date, adj)
  }

  const countedDays = new Set<string>(adjustmentsByDate.keys())
  for (const entry of entries) {
    countedDays.add(format(new Date(entry.start_time), 'yyyy-MM-dd'))
  }

  let totalTargetHours = 0
  for (const dayKey of countedDays) {
    const isoWeekday = getISODay(parseISO(dayKey))
    const baseHours = getBaseTargetHoursForWeekday(settings, isoWeekday)
    const effectiveHours = getEffectiveTargetHours(
      baseHours,
      adjustmentsByDate.get(dayKey)
    )
    totalTargetHours += effectiveHours
  }

  return Math.round(totalTargetHours * 3600)
}

export const buildReportSummary = (params: {
  entries: TimelineEntryDto[]
  rows: ReportRow[]
  adjustments: DayAdjustment[]
  settings: Record<string, string>
}): ReportSummary => {
  const totalDurationSeconds = params.rows.reduce(
    (acc, curr) => acc + curr.durationSeconds,
    0
  )
  const targetDurationSeconds = calculateTargetDurationSeconds(
    params.entries,
    params.adjustments,
    params.settings
  )
  return {
    totalDurationSeconds,
    targetDurationSeconds,
    overtimeSeconds: totalDurationSeconds - targetDurationSeconds,
  }
}

export const formatSignedReportDuration = (
  seconds: number,
  timeFormat: string | undefined,
  numberFormat?: string,
  showSeconds = false
): string => {
  const absSeconds = Math.abs(seconds)
  const formatted = formatReportDuration(
    absSeconds,
    timeFormat,
    numberFormat,
    showSeconds
  )
  const isZero =
    timeFormat === 'decimal'
      ? Number((absSeconds / 3600).toFixed(2)) === 0
      : Math.round(absSeconds) === 0
  if (isZero) return formatted
  return seconds > 0 ? `+${formatted}` : `-${formatted}`
}
