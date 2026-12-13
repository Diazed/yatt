import { onMounted, onUnmounted, reactive, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import * as E from 'fp-ts/Either'
import { getSettings, setSetting } from '../api'

export type BidiProvider = 'gitlab' | 'jira'
export type WorklogSyncMode = 'manual' | 'on_switch' | 'on_complete' | 'auto'

const BIDI_SUFFIXES = {
  syncStatus: 'sync_status',
  closeOnComplete: 'close_on_complete',
  syncDueDate: 'sync_due_date',
  syncPriority: 'sync_priority',
  syncDescription: 'sync_description',
  syncEstimate: 'sync_estimate',
  syncWorklog: 'sync_worklog',
  worklogMode: 'worklog_mode',
  allowComments: 'allow_comments',
} as const

export interface BidirectionalSyncConfig {
  syncStatus: boolean
  closeOnComplete: boolean
  syncDueDate: boolean
  syncPriority: boolean
  syncDescription: boolean
  syncEstimate: boolean
  syncWorklog: boolean
  worklogMode: WorklogSyncMode
  allowComments: boolean
}

export type BidirectionalBooleanField = Exclude<keyof BidirectionalSyncConfig, 'worklogMode'>

const EVENT_BIDI_UPDATED = 'integrations-bidi-settings-updated'

const DEFAULT_CONFIG: BidirectionalSyncConfig = {
  syncStatus: true,
  closeOnComplete: true,
  syncDueDate: true,
  syncPriority: true,
  syncDescription: true,
  syncEstimate: true,
  syncWorklog: true,
  worklogMode: 'manual',
  allowComments: true,
}

const getSettingWithFallback = (
  map: Map<string, string>,
  provider: BidiProvider,
  suffix: string
): string | undefined => map.get(`${provider}_bidi_${suffix}`) ?? map.get(`integrations_bidi_${suffix}`)

const parseBool = (raw: string | undefined, fallback: boolean): boolean => {
  if (raw === 'true' || raw === '1') return true
  if (raw === 'false' || raw === '0') return false
  return fallback
}

const parseWorklogMode = (raw: string | undefined): WorklogSyncMode => {
  if (raw === 'on_switch' || raw === 'on_complete' || raw === 'auto' || raw === 'manual') {
    return raw
  }
  return 'manual'
}

export async function loadBidirectionalSyncSnapshot(
  provider: BidiProvider
): Promise<BidirectionalSyncConfig> {
  const res = await getSettings()()
  if (E.isLeft(res)) return { ...DEFAULT_CONFIG }
  const map = new Map(res.right.map((s) => [s.key, s.value]))
  return {
    syncStatus: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.syncStatus), true),
    closeOnComplete: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.closeOnComplete), true),
    syncDueDate: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.syncDueDate), true),
    syncPriority: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.syncPriority), true),
    syncDescription: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.syncDescription), true),
    syncEstimate: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.syncEstimate), true),
    syncWorklog: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.syncWorklog), true),
    worklogMode: parseWorklogMode(getSettingWithFallback(map, provider, BIDI_SUFFIXES.worklogMode)),
    allowComments: parseBool(getSettingWithFallback(map, provider, BIDI_SUFFIXES.allowComments), true),
  }
}

export function useBidirectionalSyncSettings(provider: MaybeRefOrGetter<BidiProvider>) {
  const loading = ref(false)
  const config = reactive<BidirectionalSyncConfig>({ ...DEFAULT_CONFIG })

  const refresh = async () => {
    loading.value = true
    Object.assign(config, await loadBidirectionalSyncSnapshot(toValue(provider)))
    loading.value = false
  }

  const toggle = async (field: BidirectionalBooleanField, next: boolean) => {
    config[field] = next
    const key = `${toValue(provider)}_bidi_${BIDI_SUFFIXES[field]}`
    await setSetting(key, next ? 'true' : 'false')()
    window.dispatchEvent(new Event(EVENT_BIDI_UPDATED))
  }

  const setWorklogMode = async (mode: WorklogSyncMode) => {
    config.worklogMode = mode
    const key = `${toValue(provider)}_bidi_${BIDI_SUFFIXES.worklogMode}`
    await setSetting(key, mode)()
    window.dispatchEvent(new Event(EVENT_BIDI_UPDATED))
  }

  watch(
    () => toValue(provider),
    () => {
      void refresh()
    }
  )

  const handleExternalUpdate = () => {
    void refresh()
  }

  onMounted(() => {
    void refresh()
    window.addEventListener(EVENT_BIDI_UPDATED, handleExternalUpdate)
  })

  onUnmounted(() => {
    window.removeEventListener(EVENT_BIDI_UPDATED, handleExternalUpdate)
  })

  return { config, loading, refresh, toggle, setWorklogMode }
}
