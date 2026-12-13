import type { DayAdjustment } from '../api'

export const DAY_ADJUSTMENTS_UPDATED_EVENT = 'day-adjustments-updated'

export const emitDayAdjustmentsUpdated = (): void => {
  window.dispatchEvent(new Event(DAY_ADJUSTMENTS_UPDATED_EVENT))
}

export const getBaseTargetHoursForWeekday = (
  settings: Record<string, string>,
  isoWeekday: number
): number => {
  const raw = settings[`target_hours_${isoWeekday}`]
  if (raw !== undefined && raw.trim() !== '') {
    const parsed = Number.parseFloat(raw.replace(',', '.'))
    if (Number.isFinite(parsed)) return Math.max(0, parsed)
  }
  return isoWeekday <= 5 ? 8 : 0
}

export const getEffectiveTargetHours = (
  baseHours: number,
  adjustment?: Pick<DayAdjustment, 'target_minutes'> | null
): number => (adjustment ? adjustment.target_minutes / 60 : baseHours)

export const formatTargetMinutes = (minutes: number): string => {
  const safe = Math.max(0, Math.round(minutes))
  const h = Math.floor(safe / 60)
  const m = safe % 60
  if (m === 0) return `${h}h`
  if (h === 0) return `${m}m`
  return `${h}h ${m}m`
}

export const getAdjustmentBadgeClass = (
  adjustment: Pick<DayAdjustment, 'target_minutes'>
): string =>
  adjustment.target_minutes === 0
    ? 'bg-success/12 text-success border-success/30'
    : 'bg-primary/12 text-primary border-primary/30'

export const formatAdjustmentLabel = (
  adjustment: Pick<DayAdjustment, 'target_minutes' | 'note'>
): string => {
  const targetStr = `Soll ${formatTargetMinutes(adjustment.target_minutes)}`
  return adjustment.note ? `${adjustment.note} · ${targetStr}` : targetStr
}
