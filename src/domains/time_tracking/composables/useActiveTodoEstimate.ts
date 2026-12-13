import { computed, onMounted, onUnmounted, ref, watch, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import { getTodo } from '../../todo/api'
import { useSettings } from '../../setting/composables/useSettings'
import { formatDurationDisplay } from './timeDurationHelpers'
import type { TimelineEntryDto } from '../api'

export type EstimateClockState = 'none' | 'normal' | 'warning' | 'overtime'

const REFRESH_EVENTS = ['todos-updated', 'timer-started', 'timer-stopped', 'timer-updated'] as const

const computeEstimateState = (ratio: number | null): EstimateClockState => {
  if (ratio === null) return 'none'
  if (ratio > 1) return 'overtime'
  if (ratio >= 0.95) return 'warning'
  return 'normal'
}

export function useActiveTodoEstimate(
  activeEntry: Ref<TimelineEntryDto | null>,
  durationSeconds: Ref<number>
) {
  const estimatedSeconds = ref<number | null>(null)
  const priorSeconds = ref(0)
  let loadSeq = 0

  const resetEstimate = () => {
    estimatedSeconds.value = null
    priorSeconds.value = 0
  }

  const loadTodoEstimate = async () => {
    const seq = ++loadSeq
    const todoId = activeEntry.value?.todo_id ?? null
    if (!todoId) {
      resetEstimate()
      return
    }
    const res = await getTodo(todoId)()
    if (seq !== loadSeq || activeEntry.value?.todo_id !== todoId) return
    if (E.isRight(res)) {
      estimatedSeconds.value = res.right.estimated_seconds
      priorSeconds.value = Math.max(0, res.right.tracked_seconds - durationSeconds.value)
    } else {
      resetEstimate()
    }
  }

  watch(
    () => activeEntry.value?.todo_id ?? null,
    () => {
      resetEstimate()
      void loadTodoEstimate()
    },
    { immediate: true }
  )
  const handleRefresh = () => { void loadTodoEstimate() }

  onMounted(() => REFRESH_EVENTS.forEach((ev) => window.addEventListener(ev, handleRefresh)))
  onUnmounted(() => REFRESH_EVENTS.forEach((ev) => window.removeEventListener(ev, handleRefresh)))

  const hasActiveTodo = computed(() => Boolean(activeEntry.value?.todo_id))
  const totalTodoSeconds = computed(() => priorSeconds.value + durationSeconds.value)

  const ratio = computed(() => {
    if (!hasActiveTodo.value || !estimatedSeconds.value || estimatedSeconds.value <= 0) return null
    return totalTodoSeconds.value / estimatedSeconds.value
  })

  const estimateState = computed<EstimateClockState>(() => computeEstimateState(ratio.value))

  const progressPercent = computed(() => {
    if (ratio.value === null) return 0
    const raw = Math.min(100, ratio.value * 100)
    return totalTodoSeconds.value > 0 ? Math.max(3, raw) : 0
  })

  const { settings } = useSettings()
  const showSeconds = computed(() => settings.value.show_seconds === 'true')
  const formatEstimate = (secs: number) => formatDurationDisplay(secs, showSeconds.value)

  const estimateLabel = computed(() =>
    hasActiveTodo.value && estimatedSeconds.value ? formatEstimate(estimatedSeconds.value) : ''
  )

  const overtimeText = computed(() => {
    if (!hasActiveTodo.value || estimateState.value !== 'overtime' || !estimatedSeconds.value) return ''
    return `+${formatEstimate(totalTodoSeconds.value - estimatedSeconds.value)}`
  })

  const estimateTooltip = computed(() => {
    if (!hasActiveTodo.value || !estimatedSeconds.value) return ''
    const pct = Math.round((ratio.value ?? 0) * 100)
    return `Schätzung: ${formatEstimate(totalTodoSeconds.value)} / ${estimateLabel.value} · ${pct}%`
  })

  return {
    estimatedSeconds,
    estimateState,
    progressPercent,
    estimateLabel,
    overtimeText,
    estimateTooltip,
  }
}
