import { ref, computed } from 'vue'
import * as E from 'fp-ts/Either'
import { useMeetingStore } from '../../store'
import type { Meeting } from '../../api'
import { getAllActivities, type Activity } from '../../../activity/api'
import { getProjects, type Project } from '../../../project/api'
import { getTags, type Tag } from '../../../tag/api'
import { useSettings } from '../../../setting/composables/useSettings'

const DAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const getDefaultWorkDays = (settings: Record<string, string>): string[] =>
  DAY_NAMES.map((_, i) => i)
    .filter((i) => Number(settings[`target_hours_${i + 1}`] ?? 0) > 0)
    .map(String)

const createEmptyMeeting = (): Partial<Meeting> => ({
  name: '',
  days_of_week: '',
  start_time: '12:00',
  estimated_duration: null,
  auto_stop: false,
  activity_id: null,
  default_tags: [],
})

const resolveActivityName = (
  activityId: string | null,
  activities: Activity[],
  projects: Project[]
): string => {
  if (!activityId) return '-'
  const activity = activities.find((a) => a.id === activityId)
  if (!activity) return activityId
  const project = projects.find((p) => p.id === activity.project_id)
  return project ? `${project.name} > ${activity.name}` : activity.name
}

const formatDaysString = (daysStr: string): string => {
  if (!daysStr) return '-'
  return daysStr
    .split(',')
    .map((d) => DAY_NAMES[parseInt(d, 10)])
    .join(', ')
}

const buildMeetingPayload = (
  edited: Partial<Meeting>,
  selectedDays: string[],
  selectedTags: string[]
) => ({
  name: edited.name || '',
  daysOfWeek: selectedDays.join(','),
  startTime: edited.start_time || '12:00',
  estimatedDuration: edited.estimated_duration || null,
  autoStop: edited.auto_stop || false,
  activityId: edited.activity_id || null,
  tags: selectedTags,
})

const saveMeetingRecord = async (
  store: ReturnType<typeof useMeetingStore>,
  edited: Partial<Meeting>,
  selectedDays: string[],
  selectedTags: string[]
): Promise<boolean> => {
  const payload = buildMeetingPayload(edited, selectedDays, selectedTags)
  try {
    if (edited.id) {
      await store.updateMeeting({ id: edited.id, ...payload })
    } else {
      await store.createMeeting(payload)
    }
    return true
  } catch (error) {
    console.error('Failed to save meeting', error)
    return false
  }
}

export function useMeetingManager() {
  const meetingStore = useMeetingStore()
  const { settings, loadSettings } = useSettings()
  const meetings = computed(() => meetingStore.meetings.value)
  const availableActivities = ref<Activity[]>([])
  const availableProjects = ref<Project[]>([])
  const availableTags = ref<Tag[]>([])
  const dialog = ref(false)
  const editedItem = ref<Partial<Meeting>>(createEmptyMeeting())
  const selectedDays = ref<string[]>([])
  const selectedTags = ref<string[]>([])

  const getActivityName = (activityId: string | null): string =>
    resolveActivityName(activityId, availableActivities.value, availableProjects.value)

  const filterMeeting = (item: Meeting, query: string): boolean => {
    const q = query.toLowerCase()
    if (item.name.toLowerCase().includes(q)) return true
    return Boolean(
      item.activity_id && getActivityName(item.activity_id).toLowerCase().includes(q)
    )
  }

  const loadItems = async (): Promise<void> => {
    await meetingStore.loadMeetings()
  }

  const loadDependencies = async (): Promise<void> => {
    const [activitiesRes, projectsRes, tagsRes] = await Promise.all([
      getAllActivities()(),
      getProjects()(),
      getTags()(),
      loadSettings(),
    ])
    if (E.isRight(activitiesRes)) availableActivities.value = activitiesRes.right
    if (E.isRight(projectsRes)) availableProjects.value = projectsRes.right
    if (E.isRight(tagsRes)) availableTags.value = tagsRes.right
  }

  const openDialog = (item?: Meeting): void => {
    editedItem.value = item ? { ...item } : createEmptyMeeting()
    selectedDays.value = item
      ? item.days_of_week.split(',').filter((d) => d !== '')
      : getDefaultWorkDays(settings.value)
    selectedTags.value = item ? item.default_tags?.map((t) => t.id) || [] : []
    dialog.value = true
  }

  const save = async (): Promise<void> => {
    const ok = await saveMeetingRecord(meetingStore, editedItem.value, selectedDays.value, selectedTags.value)
    if (ok) dialog.value = false
  }

  const executeDelete = async (item: Meeting): Promise<void> => {
    try {
      await meetingStore.deleteMeeting(item.id)
    } catch (error) {
      console.error('Failed to delete meeting', error)
    }
  }

  return {
    meetings,
    availableActivities,
    availableTags,
    dialog,
    dayNames: DAY_NAMES,
    editedItem,
    selectedDays,
    selectedTags,
    filterMeeting,
    loadItems,
    loadDependencies,
    getActivityName,
    formatDays: formatDaysString,
    openDialog,
    save,
    executeDelete,
  }
}
