import { computed, onMounted, ref } from 'vue'
import * as E from 'fp-ts/Either'
import { getTodos, type TodoDto } from '../../../todo/api'
import { useSettings } from '../../../setting/composables/useSettings'
import type {
  EstimationInsight, EstimationSummary, ProjectEstimationStat,
  SizeBucketKey, SizeBucketStat, TolerancePercent,
} from './estimationAnalyticsTypes'
import {
  analyzeTodos, buildProjectFilterOptions, computeProjectStats, computeSizeBuckets,
  computeSummary, formatDecimal, formatSignedPercent, hasEstimateAndActual,
} from './estimationAnalyticsHelpers'

const BUCKET_INSIGHT_LABELS: Record<SizeBucketKey, string> = {
  short: 'kurzen Tasks unter 30 Min.', medium: 'mittleren Tasks von 30 Min. bis 2 Std.', long: 'langen Tasks über 2 Std.',
}

const buildOverallInsight = (
  summary: EstimationSummary,
  numberFormat: string
): EstimationInsight | null => {
  if (summary.totalCount < 2) return null
  const medPct = formatSignedPercent(summary.medianDeviationPercent)
  if (summary.medianDeviationPercent >= 10) {
    const mult = formatDecimal(summary.recommendedMultiplier, 2, numberFormat)
    return {
      id: 'overall', tone: 'warning', icon: 'up', title: 'Generell zu kurz geschätzt', metric: `Median ${medPct}`,
      description: `Generell oft zu kurz geschätzt – plane künftig ca. ${mult}× Zeit ein.`,
    }
  }
  if (summary.medianDeviationPercent <= -10) {
    return {
      id: 'overall', tone: 'info', icon: 'down', title: 'Generell zu lang geschätzt', metric: `Median ${medPct}`,
      description: 'Generell oft zu lang geschätzt – deine Tasks gehen oft schneller als gedacht.',
    }
  }
  if (summary.withinEstimatePercent >= 70) {
    return {
      id: 'overall', tone: 'success', icon: 'check', title: 'Starke Treffsicherheit',
      description: `Starke Treffsicherheit: ${Math.round(summary.withinEstimatePercent)} % deiner Tasks lagen im Zielkorridor.`,
    }
  }
  return {
    id: 'overall', tone: 'info', icon: 'bulb', title: 'Ausgeglichener Median', metric: `Median ${medPct}`,
    description: `Im Median ausgewogen bei ${Math.round(summary.withinEstimatePercent)} % Trefferquote – einzelne Tasks streuen stärker.`,
  }
}

const buildBucketInsights = (buckets: SizeBucketStat[]): EstimationInsight[] =>
  buckets
    .filter((b) => b.count >= 2 && Math.abs(b.medianDeviationPercent) >= 15)
    .map((b) => {
      const isUnder = b.medianDeviationPercent > 0
      const direction = isUnder ? 'zu kurz' : 'zu lang'
      return {
        id: `bucket-${b.key}`,
        tone: isUnder ? 'warning' : 'info',
        icon: isUnder ? 'up' : 'down',
        title: `${b.shortLabel}-Tasks oft ${direction}`,
        metric: `Median ${formatSignedPercent(b.medianDeviationPercent)}`,
        description: `Bei ${BUCKET_INSIGHT_LABELS[b.key]} oft ${direction} geschätzt.`,
      }
    })

const buildProjectInsights = (projects: ProjectEstimationStat[]): EstimationInsight[] => {
  const eligible = projects.filter((p) => p.count >= 2)
  const insights: EstimationInsight[] = []
  const best = [...eligible]
    .filter((p) => p.withinPercent >= 75)
    .sort((a, b) => b.withinPercent - a.withinPercent)[0]
  if (best) {
    insights.push({
      id: `proj-best-${best.projectId}`, tone: 'success', icon: 'check',
      title: `Präzise in ${best.projectName}`,
      description: `In ${best.projectName}: ${Math.round(best.withinPercent)} % innerhalb der Schätzung.`,
    })
  }
  const worst = [...eligible]
    .filter((p) => Math.abs(p.medianDeviationPercent) >= 20 && p.projectId !== best?.projectId)
    .sort((a, b) => Math.abs(b.medianDeviationPercent) - Math.abs(a.medianDeviationPercent))[0]
  if (worst) {
    const isUnder = worst.medianDeviationPercent > 0
    const direction = isUnder ? 'zu kurz' : 'zu lang'
    insights.push({
      id: `proj-worst-${worst.projectId}`,
      tone: isUnder ? 'warning' : 'info',
      icon: isUnder ? 'up' : 'down',
      title: `Abweichung in ${worst.projectName}`,
      metric: `Median ${formatSignedPercent(worst.medianDeviationPercent)}`,
      description: `In ${worst.projectName} oft ${direction} geschätzt.`,
    })
  }
  return insights
}

const fetchAllTodos = async (): Promise<{ todos: TodoDto[] | null; error: string }> => {
  const res = await getTodos(null, true)()
  if (E.isRight(res)) return { todos: res.right, error: '' }
  console.error('Failed to fetch todos for estimation analytics:', res.left)
  return { todos: null, error: 'Aufgaben konnten nicht geladen werden.' }
}

export function useEstimationAnalytics() {
  const { settings, loadSettings } = useSettings()
  const loading = ref(false)
  const errorMessage = ref('')
  const allTodos = ref<TodoDto[]>([])
  const includeInProgress = ref(false)
  const selectedProjectId = ref('all')
  const tolerancePercent = ref<TolerancePercent>(10)

  const reload = async (): Promise<void> => {
    loading.value = true
    const result = await fetchAllTodos()
    if (result.todos) allTodos.value = result.todos
    errorMessage.value = result.error
    loading.value = false
  }

  onMounted(() => {
    void loadSettings()
    void reload()
  })

  const numberFormat = computed(() => settings.value.reporting_number_format || 'eu')
  const totalAvailableCount = computed(() => allTodos.value.filter(hasEstimateAndActual).length)
  const projectOptions = computed(() => buildProjectFilterOptions(allTodos.value))
  const analyzedTasks = computed(() =>
    analyzeTodos(allTodos.value, {
      includeInProgress: includeInProgress.value,
      selectedProjectId: selectedProjectId.value,
      tolerancePercent: tolerancePercent.value,
    })
  )
  const summary = computed(() => computeSummary(analyzedTasks.value))
  const sizeBuckets = computed(() => computeSizeBuckets(analyzedTasks.value))
  const projectStats = computed(() => computeProjectStats(analyzedTasks.value, tolerancePercent.value))
  const topDeviations = computed(() =>
    [...analyzedTasks.value].sort((a, b) => Math.abs(b.deviationPercent) - Math.abs(a.deviationPercent)).slice(0, 8)
  )
  const insights = computed(() => {
    const overall = buildOverallInsight(summary.value, numberFormat.value)
    return [...(overall ? [overall] : []), ...buildBucketInsights(sizeBuckets.value), ...buildProjectInsights(projectStats.value)]
  })
  const toleranceSelectModel = computed({
    get: () => String(tolerancePercent.value),
    set: (val: string) => {
      const n = Number(val)
      if (n === 0 || n === 10 || n === 15 || n === 25) tolerancePercent.value = n
    },
  })

  return {
    loading, errorMessage, includeInProgress, selectedProjectId, tolerancePercent,
    toleranceSelectModel, projectOptions, numberFormat, totalAvailableCount,
    analyzedTasks, summary, sizeBuckets, projectStats, topDeviations, insights, reload,
  }
}
