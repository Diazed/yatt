import { format } from 'date-fns'
import type { TimelineEntryDto } from '../../api'
import { computeNetWorkedSeconds } from '../../composables/timeDurationHelpers'

export interface ChartOptionItem {
  title: string
  value: string
}

export interface TooltipContextLike {
  dataset: { label?: string }
  parsed: { y?: number | null } | number | null
}

export const CHART_TYPES: ChartOptionItem[] = [
  { title: 'Balkendiagramm', value: 'bar' },
  { title: 'Gestapeltes Balkendiagramm', value: 'stacked-bar' },
  { title: 'Liniendiagramm', value: 'line' },
  { title: 'Kuchendiagramm', value: 'pie' },
  { title: 'Donut-Diagramm', value: 'doughnut' },
]

export const X_AXIS_OPTIONS: ChartOptionItem[] = [
  { title: 'Datum', value: 'day' },
  { title: 'Projekt', value: 'project' },
  { title: 'Tätigkeit', value: 'activity' },
  { title: 'Todo', value: 'todo' },
  { title: 'Tag', value: 'tag' },
]

export const Y_AXIS_OPTIONS: ChartOptionItem[] = [
  { title: 'Dauer', value: 'duration' },
  { title: 'Anzahl der Einträge', value: 'count' },
]

export const ALL_STACKING_OPTIONS: ChartOptionItem[] = [
  { title: 'Keine', value: 'none' },
  { title: 'Projekt', value: 'project' },
  { title: 'Tätigkeit', value: 'activity' },
  { title: 'Todo', value: 'todo' },
  { title: 'Tag', value: 'tag' },
]

const formatTodoDimension = (entry: TimelineEntryDto): string => {
  if (!entry.todo_title) return 'Ohne Todo'
  if (entry.todo_gitlab_iid != null) {
    return `#${entry.todo_gitlab_iid} ${entry.todo_title}`
  }
  return entry.todo_title
}

export const calculateEntryDuration = (entry: TimelineEntryDto): number =>
  computeNetWorkedSeconds(entry)

export const getEntryCategories = (
  entry: TimelineEntryDto,
  dimension: string
): string[] => {
  switch (dimension) {
    case 'day':
      return [format(new Date(entry.start_time), 'dd.MM.')]
    case 'project':
      return [entry.project_name || 'Kein Projekt']
    case 'activity':
      return [entry.activity_name || 'Unbekannte Tätigkeit']
    case 'todo':
      return [formatTodoDimension(entry)]
    case 'tag':
      return entry.tags?.length
        ? entry.tags.map((t) => t.name)
        : ['Ohne Tag']
    default:
      return ['Unbekannt']
  }
}

const formatTooltipLabel = (
  context: TooltipContextLike,
  unit: string
): string => {
  const prefix = context.dataset.label ? `${context.dataset.label}: ` : ''
  const parsed = context.parsed

  if (typeof parsed === 'number') {
    return `${prefix}${parsed}${unit}`
  }
  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    parsed.y !== undefined &&
    parsed.y !== null
  ) {
    return `${prefix}${parsed.y}${unit}`
  }
  return prefix
}

export const buildChartOptions = (params: {
  chartType: string
  stacking: string
  yAxis: string
}) => {
  const isStacked = params.chartType === 'stacked-bar'
  const isPieOrDoughnut =
    params.chartType === 'pie' || params.chartType === 'doughnut'
  const hasSubCategory = params.stacking !== 'none' && !isPieOrDoughnut
  const yAxisLabel = params.yAxis === 'count' ? 'Anzahl' : 'Stunden'
  const unit = params.yAxis === 'count' ? '' : ' h'

  const gridColor = 'rgba(148, 163, 184, 0.14)'
  const tickColor = '#94a3b8'

  return {
    responsive: true,
    maintainAspectRatio: false,
    elements: {
      bar: { borderRadius: 6, borderSkipped: 'bottom' as const },
    },
    plugins: {
      legend: {
        display: hasSubCategory || isPieOrDoughnut,
        labels: { color: tickColor, usePointStyle: true, padding: 16 },
      },
      tooltip: {
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (context: TooltipContextLike) =>
            formatTooltipLabel(context, unit),
        },
      },
    },
    scales: isPieOrDoughnut
      ? {}
      : {
          x: {
            stacked: isStacked,
            grid: { display: false },
            ticks: { color: tickColor },
            border: { display: false },
          },
          y: {
            stacked: isStacked,
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: { color: tickColor },
            border: { display: false },
            title: { display: true, text: yAxisLabel, color: tickColor },
          },
        },
  }
}
