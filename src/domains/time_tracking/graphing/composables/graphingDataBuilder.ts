import { format, eachDayOfInterval } from 'date-fns'
import type { TimelineEntryDto } from '../../api'
import { calculateEntryDuration, getEntryCategories } from './graphingConfig'

const CHART_COLORS = [
  '#4CAF50', '#2196F3', '#FFC107', '#E91E63', '#9C27B0',
  '#00BCD4', '#FF9800', '#8BC34A', '#F44336', '#3F51B5',
]

export interface ChartBuildParams {
  entries: TimelineEntryDto[]
  startDate: Date
  endDate: Date
  chartType: string
  xAxis: string
  yAxis: string
  stacking: string
}

const formatChartValue = (value: number, yAxis: string): number =>
  yAxis === 'count' ? value : Number((value / 3600).toFixed(2))

const getEntryMetricValue = (entry: TimelineEntryDto, yAxis: string): number =>
  yAxis === 'count' ? 1 : calculateEntryDuration(entry)

const buildLabels = (params: {
  entries: TimelineEntryDto[]
  startDate: Date
  endDate: Date
  xAxis: string
}): string[] => {
  if (params.xAxis === 'day') {
    return eachDayOfInterval({
      start: params.startDate,
      end: params.endDate,
    }).map((d) => format(d, 'dd.MM.'))
  }

  const set = new Set<string>()
  for (const entry of params.entries) {
    for (const cat of getEntryCategories(entry, params.xAxis)) {
      set.add(cat)
    }
  }
  return Array.from(set)
}

const getOrCreateAxisMap = (
  stackedMap: Map<string, Map<string, number>>,
  labels: string[],
  xCat: string
): Map<string, number> => {
  const existing = stackedMap.get(xCat)
  if (existing) return existing
  const created = new Map<string, number>()
  stackedMap.set(xCat, created)
  if (!labels.includes(xCat)) labels.push(xCat)
  return created
}

const accumulateEntryStacks = (params: {
  entry: TimelineEntryDto
  xAxis: string
  stacking: string
  yAxis: string
  labels: string[]
  stackedMap: Map<string, Map<string, number>>
  allStacks: Set<string>
}) => {
  const val = getEntryMetricValue(params.entry, params.yAxis)
  const stackCats = getEntryCategories(params.entry, params.stacking)
  for (const xCat of getEntryCategories(params.entry, params.xAxis)) {
    const xMap = getOrCreateAxisMap(params.stackedMap, params.labels, xCat)
    for (const sCat of stackCats) {
      params.allStacks.add(sCat)
      xMap.set(sCat, (xMap.get(sCat) || 0) + val)
    }
  }
}

const buildStackedDatasets = (params: {
  entries: TimelineEntryDto[]
  labels: string[]
  xAxis: string
  stacking: string
  yAxis: string
}) => {
  const stackedMap = new Map<string, Map<string, number>>()
  const allStacks = new Set<string>()
  for (const label of params.labels) stackedMap.set(label, new Map())

  for (const entry of params.entries) {
    accumulateEntryStacks({
      entry,
      xAxis: params.xAxis,
      stacking: params.stacking,
      yAxis: params.yAxis,
      labels: params.labels,
      stackedMap,
      allStacks,
    })
  }

  return Array.from(allStacks).map((stack, idx) => {
    const color = CHART_COLORS[idx % CHART_COLORS.length]
    return {
      label: stack,
      backgroundColor: color,
      borderColor: color,
      data: params.labels.map((x) =>
        formatChartValue(stackedMap.get(x)?.get(stack) || 0, params.yAxis)
      ),
    }
  })
}

const buildFlatDataset = (params: {
  entries: TimelineEntryDto[]
  labels: string[]
  xAxis: string
  yAxis: string
  isPieOrDoughnut: boolean
}) => {
  const dataMap = new Map<string, number>()
  for (const label of params.labels) dataMap.set(label, 0)

  for (const entry of params.entries) {
    const val = getEntryMetricValue(entry, params.yAxis)
    for (const xCat of getEntryCategories(entry, params.xAxis)) {
      dataMap.set(xCat, (dataMap.get(xCat) || 0) + val)
      if (!params.labels.includes(xCat)) params.labels.push(xCat)
    }
  }

  return [
    {
      label: params.yAxis === 'count' ? 'Anzahl Einträge' : 'Stunden',
      backgroundColor: params.isPieOrDoughnut
        ? CHART_COLORS.slice(0, params.labels.length)
        : CHART_COLORS[0],
      borderColor: params.isPieOrDoughnut ? '#fff' : CHART_COLORS[0],
      data: params.labels.map((l) =>
        formatChartValue(dataMap.get(l) || 0, params.yAxis)
      ),
    },
  ]
}

export const buildChartData = (params: ChartBuildParams) => {
  if (!params.entries.length) return { labels: [] as string[], datasets: [] }

  const isPieOrDoughnut =
    params.chartType === 'pie' || params.chartType === 'doughnut'
  const hasSubCategory = params.stacking !== 'none' && !isPieOrDoughnut
  const labels = buildLabels(params)

  const datasets = hasSubCategory
    ? buildStackedDatasets({ ...params, labels })
    : buildFlatDataset({ ...params, labels, isPieOrDoughnut })

  return { labels, datasets }
}
