import type { TodoDto } from '../../../todo/api'
import type {
  AnalyzedTask,
  EstimationSummary,
  EstimationTendency,
  ProjectEstimationStat,
  ProjectFilterOption,
  SizeBucketKey,
  SizeBucketStat,
  TolerancePercent,
} from './estimationAnalyticsTypes'

const SIZE_BUCKET_META: Array<{ key: SizeBucketKey; label: string; shortLabel: string }> = [
  { key: 'short', label: 'Kurz · < 30 Min', shortLabel: 'Kurz' },
  { key: 'medium', label: 'Mittel · 30 Min – 2 Std', shortLabel: 'Mittel' },
  { key: 'long', label: 'Lang · > 2 Std', shortLabel: 'Lang' },
]

export const formatDecimal = (value: number, decimals: number, numberFormat: string): string => {
  const raw = value.toFixed(decimals)
  return numberFormat === 'us' ? raw : raw.replace('.', ',')
}

export const formatSignedPercent = (value: number): string => {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded} %` : `${rounded} %`
}

const computeMedian = (values: number[]): number => {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

const classifyTendency = (
  deviationPercent: number,
  tolerance: TolerancePercent
): EstimationTendency => {
  if (tolerance === 0) return deviationPercent <= 0 ? 'accurate' : 'under'
  if (Math.abs(deviationPercent) <= tolerance) return 'accurate'
  return deviationPercent > 0 ? 'under' : 'over'
}

const classifySizeBucket = (estimatedSeconds: number): SizeBucketKey => {
  if (estimatedSeconds < 1800) return 'short'
  return estimatedSeconds <= 7200 ? 'medium' : 'long'
}

const getActualSeconds = (todo: TodoDto): number =>
  Math.max(todo.tracked_seconds, todo.external_logged_seconds)

export const hasEstimateAndActual = (todo: TodoDto): boolean =>
  (todo.estimated_seconds ?? 0) > 0 && getActualSeconds(todo) > 0

export const buildProjectFilterOptions = (todos: TodoDto[]): ProjectFilterOption[] => {
  const map = new Map<string, string>()
  for (const todo of todos) {
    if (!hasEstimateAndActual(todo)) continue
    const id = todo.project_id ?? 'none'
    if (!map.has(id)) map.set(id, todo.project_name || 'Ohne Projekt')
  }
  const sorted = Array.from(map.entries())
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => {
      if (a.value === 'none') return 1
      if (b.value === 'none') return -1
      return a.label.localeCompare(b.label, 'de')
    })
  return [{ value: 'all', label: 'Alle Projekte' }, ...sorted]
}

export const analyzeTodos = (
  todos: TodoDto[],
  options: { includeInProgress: boolean; selectedProjectId: string; tolerancePercent: TolerancePercent }
): AnalyzedTask[] => {
  const result: AnalyzedTask[] = []
  for (const todo of todos) {
    if (!hasEstimateAndActual(todo)) continue
    if (!options.includeInProgress && todo.status_system_role !== 'done') continue
    const projectId = todo.project_id ?? 'none'
    if (options.selectedProjectId !== 'all' && projectId !== options.selectedProjectId) continue
    const estimatedSeconds = todo.estimated_seconds as number
    const actualSeconds = getActualSeconds(todo)
    const ratio = actualSeconds / estimatedSeconds
    const deviationPercent = (ratio - 1) * 100
    result.push({
      id: todo.id,
      title: todo.title,
      projectId,
      projectName: todo.project_name || 'Ohne Projekt',
      estimatedSeconds,
      actualSeconds,
      deviationPercent,
      ratio,
      tendency: classifyTendency(deviationPercent, options.tolerancePercent),
      sizeBucket: classifySizeBucket(estimatedSeconds),
      statusRole: todo.status_system_role,
    })
  }
  return result
}

export const computeSummary = (tasks: AnalyzedTask[]): EstimationSummary => {
  if (tasks.length === 0) {
    return {
      totalCount: 0, withinEstimatePercent: 0, medianDeviationPercent: 0,
      recommendedMultiplier: 1, underestimatedCount: 0, onTargetCount: 0, overestimatedCount: 0,
    }
  }
  const underestimatedCount = tasks.filter((t) => t.tendency === 'under').length
  const onTargetCount = tasks.filter((t) => t.tendency === 'accurate').length
  const overestimatedCount = tasks.length - underestimatedCount - onTargetCount
  return {
    totalCount: tasks.length,
    withinEstimatePercent: (onTargetCount / tasks.length) * 100,
    medianDeviationPercent: computeMedian(tasks.map((t) => t.deviationPercent)),
    recommendedMultiplier: computeMedian(tasks.map((t) => t.ratio)),
    underestimatedCount,
    onTargetCount,
    overestimatedCount,
  }
}

export const computeSizeBuckets = (tasks: AnalyzedTask[]): SizeBucketStat[] =>
  SIZE_BUCKET_META.map((meta) => {
    const items = tasks.filter((t) => t.sizeBucket === meta.key)
    const estSec = items.reduce((sum, t) => sum + t.estimatedSeconds, 0)
    const actSec = items.reduce((sum, t) => sum + t.actualSeconds, 0)
    return {
      key: meta.key, label: meta.label, shortLabel: meta.shortLabel, count: items.length,
      estimatedHours: Number((estSec / 3600).toFixed(2)),
      actualHours: Number((actSec / 3600).toFixed(2)),
      medianDeviationPercent: computeMedian(items.map((t) => t.deviationPercent)),
    }
  })

export const computeProjectStats = (
  tasks: AnalyzedTask[],
  tolerance: TolerancePercent
): ProjectEstimationStat[] => {
  const groups = new Map<string, { name: string; items: AnalyzedTask[] }>()
  for (const task of tasks) {
    const existing = groups.get(task.projectId)
    if (existing) existing.items.push(task)
    else groups.set(task.projectId, { name: task.projectName, items: [task] })
  }
  return Array.from(groups.entries())
    .map(([projectId, group]) => {
      const accurateCount = group.items.filter((t) => t.tendency === 'accurate').length
      const medianDeviationPercent = computeMedian(group.items.map((t) => t.deviationPercent))
      return {
        projectId, projectName: group.name, count: group.items.length,
        withinPercent: (accurateCount / group.items.length) * 100,
        medianDeviationPercent,
        tendency: classifyTendency(medianDeviationPercent, tolerance),
      }
    })
    .sort((a, b) => b.count - a.count || a.projectName.localeCompare(b.projectName, 'de'))
}
