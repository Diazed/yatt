import { ref, onMounted, onUnmounted, watch } from 'vue'
import * as E from 'fp-ts/Either'
import {
  getActivities,
  getRecentlyUsedActivities,
  type Activity,
} from '../../api'
import { getProjects, type Project } from '../../../project/api'
import {
  startTimeEntry,
  stopActiveTimeEntry,
  getActiveTimelineEntry,
  startPause,
  stopPause,
  type TimelineEntryDto,
  type Pause,
} from '../../../time_tracking/api'
import { getSettings } from '../../../setting/api'

const TIMER_EVENTS = ['timer-started', 'timer-stopped', 'timer-updated'] as const
const TIMER_STARTED_EVENT = 'timer-started'
const TIMER_STOPPED_EVENT = 'timer-stopped'

const resolveClickBehavior = async (): Promise<string> => {
  const settingsRes = await getSettings()()
  if (E.isLeft(settingsRes)) return 'pause'

  const setting =
    settingsRes.right.find(
      (x) => x.key === 'dashboard_activity_click_behavior'
    ) ??
    settingsRes.right.find((x) => x.key === 'dashboard_task_click_behavior')

  return setting?.value || 'pause'
}

const dispatchAndReload = async (
  eventName: string,
  reloadActiveEntry: () => Promise<void>
): Promise<void> => {
  window.dispatchEvent(new Event(eventName))
  await reloadActiveEntry()
}

const stopCurrentTimer = async (
  reloadActiveEntry: () => Promise<void>
): Promise<void> => {
  const result = await stopActiveTimeEntry()()
  if (E.isRight(result)) await dispatchAndReload(TIMER_STOPPED_EVENT, reloadActiveEntry)
}

const handleRunningActivityClick = async (
  entry: TimelineEntryDto,
  reloadActiveEntry: () => Promise<void>
): Promise<void> => {
  const behavior = await resolveClickBehavior()
  if (behavior === 'stop') {
    await stopCurrentTimer(reloadActiveEntry)
    return
  }

  const activePause = entry.pauses.find((p: Pause) => p.end_time === null)
  const result = activePause
    ? await stopPause(activePause.id)()
    : await startPause(entry.id)()

  if (E.isRight(result)) {
    await dispatchAndReload(TIMER_STARTED_EVENT, reloadActiveEntry)
  }
}

const fetchActivitiesByProps = async (
  isRecent?: boolean,
  projectId?: string
): Promise<Activity[] | null> => {
  if (isRecent) {
    const result = await getRecentlyUsedActivities(10)()
    return E.isRight(result) ? result.right : null
  }
  if (projectId) {
    const result = await getActivities(projectId)()
    return E.isRight(result) ? result.right : null
  }
  return []
}

export function useActivityList(props: {
  projectId?: string
  isRecent?: boolean
}) {
  const activities = ref<Activity[]>([])
  const activeEntry = ref<TimelineEntryDto | null>(null)
  const projects = ref<Project[]>([])

  const getProjectName = (projectId: string): string | undefined =>
    projects.value.find((p) => p.id === projectId)?.name

  const loadProjects = async (): Promise<void> => {
    if (!props.isRecent) return
    const result = await getProjects()()
    if (E.isRight(result)) projects.value = result.right
  }

  const loadActivities = async (): Promise<void> => {
    const loaded = await fetchActivitiesByProps(props.isRecent, props.projectId)
    if (loaded !== null) activities.value = loaded
  }

  const loadActiveEntry = async (): Promise<void> => {
    const result = await getActiveTimelineEntry()()
    activeEntry.value = E.isRight(result) ? result.right : null
  }

  const isActivityRunning = (activityId: string): boolean =>
    activeEntry.value?.activity_id === activityId

  const isActivityPaused = (activityId: string): boolean => {
    if (!isActivityRunning(activityId) || !activeEntry.value) return false
    return activeEntry.value.pauses.some((p: Pause) => p.end_time === null)
  }

  const stopActivityTimer = () => stopCurrentTimer(loadActiveEntry)

  const toggleActivityTimer = async (activityId: string): Promise<void> => {
    if (isActivityRunning(activityId) && activeEntry.value) {
      await handleRunningActivityClick(activeEntry.value, loadActiveEntry)
      return
    }
    const result = await startTimeEntry(activityId)()
    if (E.isRight(result)) {
      await dispatchAndReload(TIMER_STARTED_EVENT, loadActiveEntry)
    }
  }

  watch(() => props.projectId, loadActivities)
  watch(
    () => props.isRecent,
    () => {
      loadProjects()
      loadActivities()
    }
  )

  const handleProjectsUpdated = (): void => { void loadProjects() }
  const handleActivitiesUpdated = (): void => { void loadActivities() }

  onMounted(() => {
    loadProjects()
    loadActivities()
    loadActiveEntry()
    TIMER_EVENTS.forEach((evt) => window.addEventListener(evt, loadActiveEntry))
    window.addEventListener('projects-updated', handleProjectsUpdated)
    window.addEventListener('activities-updated', handleActivitiesUpdated)
  })

  onUnmounted(() => {
    TIMER_EVENTS.forEach((evt) => window.removeEventListener(evt, loadActiveEntry))
    window.removeEventListener('projects-updated', handleProjectsUpdated)
    window.removeEventListener('activities-updated', handleActivitiesUpdated)
  })

  return {
    activities,
    activeEntry,
    getProjectName,
    isActivityRunning,
    isActivityPaused,
    toggleActivityTimer,
    stopActivityTimer,
  }
}
