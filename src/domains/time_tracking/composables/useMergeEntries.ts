import { ref, computed } from 'vue'
import * as E from 'fp-ts/Either'
import moment from 'moment'
import { useSettings } from '../../setting/composables/useSettings'
import {
  computeNetWorkedSeconds,
  formatDurationDisplay,
  parseUtcMs,
} from './timeDurationHelpers'
import {
  processContiguousEntries,
  type TimelineEntryDto,
  type GapAction,
} from '../api'

type GapActionType = GapAction['action']

interface PerGapState {
  action: GapActionType
  activity_id: string | null
}

const ACTION_OPTIONS: Array<{ title: string; value: GapActionType }> = [
  { title: 'Als Arbeitszeit werten', value: 'work' },
  { title: 'Als Pause werten', value: 'pause' },
  { title: 'Auf andere Tätigkeit buchen', value: 'activity' },
  { title: 'Lücke bestehen lassen', value: 'keep' },
]

const getGapDurationSeconds = (
  entries: TimelineEntryDto[],
  gapIndex: number
): number => {
  const e1 = entries[gapIndex]
  const e2 = entries[gapIndex + 1]
  const end1 = e1.end_time ? parseUtcMs(e1.end_time) : Date.now()
  const start2 = parseUtcMs(e2.start_time)
  return Math.max(0, Math.floor((start2 - end1) / 1000))
}

const buildGapActions = (params: {
  count: number
  isGlobal: boolean
  globalAction: GapActionType
  globalActivityId: string | null
  perGapActions: PerGapState[]
}): GapAction[] =>
  Array.from({ length: params.count }, (_, i) => ({
    gap_index: i,
    action: params.isGlobal ? params.globalAction : params.perGapActions[i].action,
    activity_id: params.isGlobal
      ? params.globalActivityId
      : params.perGapActions[i].activity_id,
  }))

const formatMergeTime = (isoString: string | null | undefined, showSeconds: boolean): string => {
  if (!isoString) return 'Jetzt'
  const fmt = showSeconds ? 'HH:mm:ss' : 'HH:mm'
  return moment(`${isoString}Z`).format(fmt)
}

export function useMergeEntries(onUpdated: () => void) {
  const { settings } = useSettings()
  const showSeconds = computed(() => settings.value.show_seconds === 'true')
  const show = ref(false)
  const entries = ref<TimelineEntryDto[]>([])
  const activeTab = ref<'global' | 'per_gap'>('global')
  const loading = ref(false)
  const globalAction = ref<GapActionType>('work')
  const globalActivityId = ref<string | null>(null)
  const perGapActions = ref<PerGapState[]>([])

  const gapsCount = computed(() => Math.max(0, entries.value.length - 1))
  const isAsc = computed(() => (settings.value.timeline_sort_order || 'desc') === 'asc')
  const displayEntries = computed(() =>
    isAsc.value ? [...entries.value] : [...entries.value].reverse()
  )

  const formatTime = (isoString?: string | null): string =>
    formatMergeTime(isoString, showSeconds.value)

  const formatDuration = (seconds: number): string =>
    formatDurationDisplay(seconds, showSeconds.value)

  const open = (contiguousEntries: TimelineEntryDto[]) => {
    entries.value = [...contiguousEntries].sort(
      (a, b) => parseUtcMs(a.start_time) - parseUtcMs(b.start_time)
    )
    globalAction.value = 'work'
    globalActivityId.value = null
    activeTab.value = 'global'
    perGapActions.value = Array.from({ length: gapsCount.value }, () => ({
      action: 'work',
      activity_id: null,
    }))
    show.value = true
  }

  const close = () => {
    show.value = false
  }

  const save = async () => {
    loading.value = true
    const gapActions = buildGapActions({
      count: gapsCount.value,
      isGlobal: activeTab.value === 'global',
      globalAction: globalAction.value,
      globalActivityId: globalActivityId.value,
      perGapActions: perGapActions.value,
    })

    const res = await processContiguousEntries(
      entries.value.map((e) => e.id),
      gapActions
    )()
    if (E.isRight(res)) {
      onUpdated()
      show.value = false
    }
    loading.value = false
  }

  return {
    show,
    entries,
    activeTab,
    globalAction,
    globalActivityId,
    perGapActions,
    actionOptions: ACTION_OPTIONS,
    gapsCount,
    isAsc,
    displayEntries,
    formatTime,
    formatDuration,
    getDuration: (entry: TimelineEntryDto) => computeNetWorkedSeconds(entry),
    getGapDurationObj: (gapIndex: number) =>
      getGapDurationSeconds(entries.value, gapIndex),
    open,
    close,
    save,
  }
}
