import { ref, computed, onMounted, onUnmounted, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import { format } from 'date-fns'
import { getTimeEntriesInRange, getDayAdjustmentsInRange, deleteDayAdjustment, type DayAdjustment, type TimelineEntryDto } from '../../api'
import { DAY_ADJUSTMENTS_UPDATED_EVENT, emitDayAdjustmentsUpdated } from '../../composables/dayAdjustmentHelpers'
import { getAllCustomFieldNames } from '../../../activity/api'
import { useSettings } from '../../../setting/composables/useSettings'
import { resolvePresetRange } from '../../../../shared/ui/dateRangePresets'
import { buildReportHeaders, buildReportRows, formatReportDuration, type ReportHeader, type ReportRow } from './reportingHelpers'
import { buildReportSummary, formatSignedReportDuration, type ReportSummary } from './reportingSummary'
import {
  isCurrentReportingPeriod,
  resolveRangeForUnit,
  resolveSwitchUnitRange,
  resolveUnitFromPreset,
  shiftReportingPeriod,
  type ReportingPeriodUnit,
} from './reportingPeriodHelpers'

const ISO_DAY_FORMAT = 'yyyy-MM-dd'
const CURRENT_PRESET_BY_UNIT: Record<'day' | 'week' | 'month', string> = { day: 'today', week: 'this_week', month: 'this_month' }

const loadRangeReportData = async (start: Date, end: Date) => {
  const startDay = format(start, ISO_DAY_FORMAT)
  const endDay = format(end, ISO_DAY_FORMAT)
  const [entriesRes, adjustmentsRes] = await Promise.all([
    getTimeEntriesInRange(`${startDay}T00:00:00`, `${endDay}T23:59:59`)(),
    getDayAdjustmentsInRange(startDay, endDay)(),
  ])
  if (E.isLeft(entriesRes)) console.error('Failed to fetch report entries:', entriesRes.left)
  if (E.isLeft(adjustmentsRes)) console.error('Failed to fetch day adjustments:', adjustmentsRes.left)
  return { entries: E.isRight(entriesRes) ? entriesRes.right : null, adjustments: E.isRight(adjustmentsRes) ? adjustmentsRes.right : null }
}

const removeDayAdjustment = async (date: string): Promise<void> => {
  const res = await deleteDayAdjustment(date)()
  if (E.isRight(res)) emitDayAdjustmentsUpdated()
}

const useReportDerived = (
  settings: Ref<Record<string, string>>,
  rawEntries: Ref<TimelineEntryDto[]>,
  dayAdjustments: Ref<DayAdjustment[]>,
  availableCustomFields: Ref<string[]>
) => {
  const allCustomFields = computed(() => {
    const names = new Set(availableCustomFields.value)
    for (const entry of rawEntries.value) {
      for (const cf of entry.activity_custom_fields ?? []) {
        if (cf.field_name) names.add(cf.field_name)
      }
    }
    return Array.from(names)
  })
  const headers = computed<ReportHeader[]>(() => buildReportHeaders(allCustomFields.value))
  const tableItems = computed<ReportRow[]>(() => buildReportRows(rawEntries.value, allCustomFields.value))
  const summary = computed<ReportSummary>(() =>
    buildReportSummary({ entries: rawEntries.value, rows: tableItems.value, adjustments: dayAdjustments.value, settings: settings.value })
  )
  return { headers, tableItems, summary }
}

const useReportPeriod = (defaultPreset: Ref<string>, onPeriodChange: () => Promise<void>) => {
  const initialPreset = defaultPreset.value
  const [initialStart, initialEnd] = resolvePresetRange(initialPreset, new Date())
  const startDateObj = ref<Date>(initialStart)
  const endDateObj = ref<Date>(initialEnd)
  const periodUnit = ref<ReportingPeriodUnit>(resolveUnitFromPreset(initialPreset))
  const activePreset = ref<string>(initialPreset)

  const applyRange = (unit: ReportingPeriodUnit, start: Date, end: Date, preset?: string): void => {
    periodUnit.value = unit
    startDateObj.value = start
    endDateObj.value = end
    if (preset !== undefined) activePreset.value = preset
    else if (unit !== 'custom' && isCurrentReportingPeriod(unit, start, end)) activePreset.value = CURRENT_PRESET_BY_UNIT[unit]
    else activePreset.value = 'custom'
    void onPeriodChange()
  }

  const selectRange = (start: Date, end: Date, preset = 'custom'): void =>
    applyRange(resolveUnitFromPreset(preset), start, end, preset)
  const selectPeriodUnit = (unit: 'day' | 'week' | 'month'): void => {
    const [s, e] = resolveSwitchUnitRange(unit, startDateObj.value, endDateObj.value)
    applyRange(unit, s, e)
  }
  const stepPeriod = (direction: -1 | 1): void => {
    const [s, e] = shiftReportingPeriod(periodUnit.value, startDateObj.value, endDateObj.value, direction)
    applyRange(periodUnit.value, s, e)
  }
  const jumpToCurrentPeriod = (): void => {
    const fallback = resolveUnitFromPreset(defaultPreset.value)
    const customFallback = fallback === 'custom' ? 'week' : fallback
    const unit = periodUnit.value === 'custom' ? customFallback : periodUnit.value
    const [s, e] = resolveRangeForUnit(unit, new Date())
    applyRange(unit, s, e, CURRENT_PRESET_BY_UNIT[unit])
  }

  return { startDateObj, endDateObj, periodUnit, activePreset, selectRange, selectPeriodUnit, stepPeriod, jumpToCurrentPeriod }
}

export function useReporting() {
  const { settings, loadSettings } = useSettings()
  const loading = ref(false)
  const rawEntries = ref<TimelineEntryDto[]>([])
  const dayAdjustments = ref<DayAdjustment[]>([])
  const availableCustomFields = ref<string[]>([])
  const defaultDatePreset = computed(() => settings.value.reporting_default_date_range || 'this_week')

  const fetchData = async (): Promise<void> => {
    if (!period.startDateObj.value || !period.endDateObj.value) return
    loading.value = true
    try {
      const { entries, adjustments } = await loadRangeReportData(period.startDateObj.value, period.endDateObj.value)
      if (entries) rawEntries.value = entries
      if (adjustments) dayAdjustments.value = adjustments
    } finally {
      loading.value = false
    }
  }

  const period = useReportPeriod(defaultDatePreset, fetchData)
  const { headers, tableItems, summary } = useReportDerived(settings, rawEntries, dayAdjustments, availableCustomFields)
  const startDateStr = computed(() => format(period.startDateObj.value, ISO_DAY_FORMAT))
  const endDateStr = computed(() => format(period.endDateObj.value, ISO_DAY_FORMAT))
  const timeFormat = computed(() => settings.value.reporting_time_format || 'hhmm')
  const numberFormat = computed(() => settings.value.reporting_number_format || 'eu')
  const showSeconds = computed(() => settings.value.show_seconds === 'true')
  const formatDuration = (seconds: number): string =>
    formatReportDuration(seconds, timeFormat.value, numberFormat.value, showSeconds.value)
  const formatSignedDuration = (seconds: number): string =>
    formatSignedReportDuration(seconds, timeFormat.value, numberFormat.value, showSeconds.value)
  const handleAdjustmentsUpdated = () => void fetchData()

  onMounted(async () => {
    window.addEventListener(DAY_ADJUSTMENTS_UPDATED_EVENT, handleAdjustmentsUpdated)
    const [, customFieldsRes] = await Promise.all([loadSettings(), getAllCustomFieldNames()()])
    if (E.isRight(customFieldsRes)) availableCustomFields.value = customFieldsRes.right
    const preset = defaultDatePreset.value
    const [s, e] = resolvePresetRange(preset, new Date())
    period.selectRange(s, e, preset)
  })
  onUnmounted(() => {
    window.removeEventListener(DAY_ADJUSTMENTS_UPDATED_EVENT, handleAdjustmentsUpdated)
  })

  return {
    loading, ...period, startDateStr, endDateStr, timeFormat, numberFormat,
    headers, tableItems, dayAdjustments, summary, removeDayAdjustment, formatDuration, formatSignedDuration,
  }
}
