import { ref, computed, watch, onMounted } from 'vue'
import { format } from 'date-fns'
import * as E from 'fp-ts/Either'
import { getTimeEntriesInRange, type TimelineEntryDto } from '../../api'
import { useSettings } from '../../../setting/composables/useSettings'
import {
  CHART_TYPES,
  X_AXIS_OPTIONS,
  Y_AXIS_OPTIONS,
  ALL_STACKING_OPTIONS,
  buildChartOptions,
} from './graphingConfig'
import { buildChartData } from './graphingDataBuilder'

const loadEntriesInRange = async (
  start: Date,
  end: Date
): Promise<TimelineEntryDto[] | null> => {
  const sStr = `${format(start, 'yyyy-MM-dd')}T00:00:00`
  const eStr = `${format(end, 'yyyy-MM-dd')}T23:59:59`
  const res = await getTimeEntriesInRange(sStr, eStr)()
  if (E.isRight(res)) return res.right
  console.error('Failed to fetch report entries:', res.left)
  return null
}

export function useGraphing() {
  const { settings, loadSettings } = useSettings()
  const loading = ref(false)
  const rawEntries = ref<TimelineEntryDto[]>([])
  const startDateObj = ref<Date>(new Date())
  const endDateObj = ref<Date>(new Date())
  const selectedChartType = ref('bar')
  const selectedXAxis = ref('day')
  const selectedYAxis = ref('duration')
  const selectedStacking = ref('none')

  const defaultDatePreset = computed(
    () => settings.value.reporting_default_date_range || 'this_week'
  )
  const stackingOptions = computed(() =>
    ALL_STACKING_OPTIONS.filter(
      (opt) => opt.value === 'none' || opt.value !== selectedXAxis.value
    )
  )

  watch(selectedXAxis, (newX) => {
    if (selectedStacking.value === newX) selectedStacking.value = 'none'
  })

  const fetchData = async (): Promise<void> => {
    if (!startDateObj.value || !endDateObj.value) return
    loading.value = true
    try {
      const entries = await loadEntriesInRange(startDateObj.value, endDateObj.value)
      if (entries) rawEntries.value = entries
    } finally {
      loading.value = false
    }
  }

  const setDateRange = (start: Date, end: Date): void => {
    startDateObj.value = start
    endDateObj.value = end
    fetchData()
  }

  const chartData = computed(() =>
    buildChartData({
      entries: rawEntries.value,
      startDate: startDateObj.value,
      endDate: endDateObj.value,
      chartType: selectedChartType.value,
      xAxis: selectedXAxis.value,
      yAxis: selectedYAxis.value,
      stacking: selectedStacking.value,
    })
  )

  const chartOptions = computed(() =>
    buildChartOptions({
      chartType: selectedChartType.value,
      stacking: selectedStacking.value,
      yAxis: selectedYAxis.value,
    })
  )

  onMounted(() => {
    void loadSettings()
  })

  return {
    loading,
    defaultDatePreset,
    chartTypes: CHART_TYPES,
    xAxisOptions: X_AXIS_OPTIONS,
    yAxisOptions: Y_AXIS_OPTIONS,
    stackingOptions,
    selectedChartType,
    selectedXAxis,
    selectedYAxis,
    selectedStacking,
    chartData,
    chartOptions,
    setDateRange,
  }
}
