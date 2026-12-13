import { ref, computed, onMounted, onUnmounted, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import { format } from 'date-fns'
import {
  getTimeEntriesInRange,
  getDayAdjustmentsInRange,
  deleteDayAdjustment,
  type DayAdjustment,
  type TimelineEntryDto,
} from '../../api'
import {
  DAY_ADJUSTMENTS_UPDATED_EVENT,
  emitDayAdjustmentsUpdated,
} from '../../composables/dayAdjustmentHelpers'
import { useSettings } from '../../../setting/composables/useSettings'
import {
  parseJsonArray,
  buildReportHeaders,
  buildReportRows,
  formatReportDuration,
  type ReportHeader,
  type ReportRow,
} from './reportingHelpers'
import {
  buildReportSummary,
  formatSignedReportDuration,
  type ReportSummary,
} from './reportingSummary'

const ISO_DAY_FORMAT = 'yyyy-MM-dd'

const loadRangeReportData = async (start: Date, end: Date) => {
  const startDay = format(start, ISO_DAY_FORMAT)
  const endDay = format(end, ISO_DAY_FORMAT)
  const [entriesRes, adjustmentsRes] = await Promise.all([
    getTimeEntriesInRange(`${startDay}T00:00:00`, `${endDay}T23:59:59`)(),
    getDayAdjustmentsInRange(startDay, endDay)(),
  ])
  if (E.isLeft(entriesRes)) console.error('Failed to fetch report entries:', entriesRes.left)
  if (E.isLeft(adjustmentsRes)) console.error('Failed to fetch day adjustments:', adjustmentsRes.left)
  return {
    entries: E.isRight(entriesRes) ? entriesRes.right : null,
    adjustments: E.isRight(adjustmentsRes) ? adjustmentsRes.right : null,
  }
}

const removeDayAdjustment = async (date: string): Promise<void> => {
  const res = await deleteDayAdjustment(date)()
  if (E.isRight(res)) emitDayAdjustmentsUpdated()
}

const formatIsoDay = (date: Date): string => format(date, ISO_DAY_FORMAT)

const useReportDerived = (
  settings: Ref<Record<string, string>>,
  rawEntries: Ref<TimelineEntryDto[]>,
  dayAdjustments: Ref<DayAdjustment[]>
) => {
  const visibleCustomFields = computed(() =>
    parseJsonArray(settings.value.reporting_visible_custom_fields)
  )
  const headers = computed<ReportHeader[]>(() =>
    buildReportHeaders({
      hiddenColumns: parseJsonArray(settings.value.reporting_hidden_columns),
      visibleCustomFields: visibleCustomFields.value,
      columnOrder: parseJsonArray(settings.value.reporting_column_order),
    })
  )
  const tableItems = computed<ReportRow[]>(() =>
    buildReportRows(rawEntries.value, visibleCustomFields.value)
  )
  const summary = computed<ReportSummary>(() =>
    buildReportSummary({
      entries: rawEntries.value,
      rows: tableItems.value,
      adjustments: dayAdjustments.value,
      settings: settings.value,
    })
  )
  return { headers, tableItems, summary }
}

export function useReporting() {
  const { settings, loadSettings } = useSettings()

  const loading = ref(false)
  const rawEntries = ref<TimelineEntryDto[]>([])
  const dayAdjustments = ref<DayAdjustment[]>([])
  const startDateObj = ref<Date>(new Date())
  const endDateObj = ref<Date>(new Date())

  const defaultDatePreset = computed(
    () => settings.value.reporting_default_date_range || 'this_week'
  )

  const fetchData = async (): Promise<void> => {
    if (!startDateObj.value || !endDateObj.value) return
    loading.value = true
    try {
      const { entries, adjustments } = await loadRangeReportData(startDateObj.value, endDateObj.value)
      if (entries) rawEntries.value = entries
      if (adjustments) dayAdjustments.value = adjustments
    } finally {
      loading.value = false
    }
  }

  const setDateRange = (start: Date, end: Date): void => {
    startDateObj.value = start
    endDateObj.value = end
    void fetchData()
  }

  const { headers, tableItems, summary } = useReportDerived(settings, rawEntries, dayAdjustments)
  const startDateStr = computed(() => formatIsoDay(startDateObj.value))
  const endDateStr = computed(() => formatIsoDay(endDateObj.value))
  const timeFormat = computed(() => settings.value.reporting_time_format || 'hhmm')
  const numberFormat = computed(() => settings.value.reporting_number_format || 'eu')
  const showSeconds = computed(() => settings.value.show_seconds === 'true')
  const formatDuration = (seconds: number): string =>
    formatReportDuration(seconds, timeFormat.value, numberFormat.value, showSeconds.value)
  const formatSignedDuration = (seconds: number): string =>
    formatSignedReportDuration(seconds, timeFormat.value, numberFormat.value, showSeconds.value)
  const handleAdjustmentsUpdated = () => void fetchData()

  onMounted(() => {
    void loadSettings()
    window.addEventListener(DAY_ADJUSTMENTS_UPDATED_EVENT, handleAdjustmentsUpdated)
  })
  onUnmounted(() => {
    window.removeEventListener(DAY_ADJUSTMENTS_UPDATED_EVENT, handleAdjustmentsUpdated)
  })

  return {
    loading, defaultDatePreset, startDateStr, endDateStr, timeFormat, numberFormat,
    headers, tableItems, dayAdjustments, summary, setDateRange,
    removeDayAdjustment, formatDuration, formatSignedDuration,
  }
}
