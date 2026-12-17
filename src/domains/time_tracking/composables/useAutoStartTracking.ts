import * as E from 'fp-ts/Either'
import { getActiveTimeEntry, startTimeEntry } from '../api'
import { getAllActivities, getRecentlyUsedActivities } from '../../activity/api'

const resolveAutoStartActivityId = async (configuredId: string): Promise<string | null> => {
  if (configuredId) {
    const allRes = await getAllActivities()()
    if (E.isRight(allRes) && allRes.right.some((activity) => activity.id === configuredId)) {
      return configuredId
    }
  }

  const recentRes = await getRecentlyUsedActivities(1)()
  if (E.isRight(recentRes) && recentRes.right.length > 0) {
    return recentRes.right[0].id
  }

  return null
}

export const runAutoStartTracking = async (
  settingsMap: Record<string, string>
): Promise<void> => {
  if (settingsMap.auto_start_tracking_on_launch !== 'true') return

  const activeRes = await getActiveTimeEntry()()
  if (E.isLeft(activeRes) || activeRes.right !== null) return

  const configuredId = settingsMap.auto_start_tracking_activity_id?.trim() ?? ''
  const activityId = await resolveAutoStartActivityId(configuredId)
  if (!activityId) return

  const startedRes = await startTimeEntry(activityId)()
  if (E.isRight(startedRes)) {
    window.dispatchEvent(new Event('timer-started'))
    window.dispatchEvent(new Event('timer-updated'))
  }
}
